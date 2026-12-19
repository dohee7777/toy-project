import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { authApi, type Me, type Tokens } from "@/api/auth";
import { isConnectionError, setAccessToken, setRefreshHandler } from "@/api/client";

import { tokenStorage } from "./tokenStorage";

// 로그인 상태 관리
// - loading: 앱 시작 시 저장된 리프레시 토큰으로 자동 로그인 시도 중 (LD-01)
// - offline: 서버에 닿지 못함 (LD-01 연결 실패 화면, 다시 시도)
// - signedOut: 시작 화면(ON-01)부터
// - signedIn: 탭 화면. 이용 정지(AU-02)·졸업(AU-03)은 user.verifyStatus 로 src/app/_layout.tsx 에서 화면을 나눔
export type AuthStatus = "loading" | "offline" | "signedOut" | "signedIn";

type AuthContextValue = {
  status: AuthStatus;
  user: Me | null;
  // 가입·로그인 성공 후 호출. remember=false 면 자동 로그인 안 함
  signIn: (tokens: Tokens, options?: { user?: Me; remember?: boolean }) => Promise<void>;
  signOut: () => Promise<void>;
  // 연결 실패 화면의 [다시 시도]
  retry: () => void;
  // 프로필 수정·재인증·졸업 처리 뒤 내 정보(GET /users/me)를 다시 받아 옴. 실패하면 이전 값 유지(null 반환)
  reloadUser: () => Promise<Me | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// 로딩 화면이 깜빡이고 사라지지 않도록 최소 표시 시간
const MIN_LOADING_MS = 700;

async function refreshAccessToken() {
  const refreshToken = await tokenStorage.getRefreshToken();
  if (!refreshToken) return null;
  const tokens = await authApi.refresh(refreshToken);
  setAccessToken(tokens.accessToken);
  if (tokens.refreshToken) await tokenStorage.setRefreshToken(tokens.refreshToken);
  return tokens.accessToken;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<Me | null>(null);
  const [attempt, setAttempt] = useState(0);

  const clearSession = useCallback(async () => {
    setAccessToken(null);
    await tokenStorage.clear();
    setUser(null);
    setStatus("signedOut");
  }, []);

  // API 요청이 401을 받으면 여기서 토큰을 갱신. 갱신도 실패하면 로그아웃 상태로
  useEffect(() => {
    setRefreshHandler(async () => {
      try {
        return await refreshAccessToken();
      } catch (e) {
        if (!isConnectionError(e)) await clearSession();
        return null;
      }
    });
    return () => setRefreshHandler(null);
  }, [clearSession]);

  // 자동 로그인 (LD-01)
  useEffect(() => {
    let cancelled = false;
    const minDelay = new Promise((resolve) => setTimeout(resolve, MIN_LOADING_MS));

    (async () => {
      let next: AuthStatus = "signedOut";
      let me: Me | null = null;
      try {
        if (await refreshAccessToken()) {
          me = await authApi.getMe();
          next = "signedIn";
        }
      } catch (e) {
        if (isConnectionError(e)) next = "offline";
        else {
          setAccessToken(null);
          await tokenStorage.clear();
        }
      }
      await minDelay;
      if (cancelled) return;
      setUser(me);
      setStatus(next);
    })();

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const signIn = useCallback<AuthContextValue["signIn"]>(async (tokens, options) => {
    setAccessToken(tokens.accessToken);
    await tokenStorage.setRefreshToken(tokens.refreshToken, options?.remember ?? true);
    setUser(options?.user ?? (await authApi.getMe()));
    setStatus("signedIn");
  }, []);

  const signOut = useCallback(async () => {
    try {
      const refreshToken = await tokenStorage.getRefreshToken();
      if (refreshToken) await authApi.logout(refreshToken);
    } catch {
      // 서버 로그아웃이 실패해도 기기에서는 로그아웃
    }
    await clearSession();
  }, [clearSession]);

  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  const reloadUser = useCallback(async () => {
    try {
      const me = await authApi.getMe();
      setUser(me);
      return me;
    } catch {
      // 다음 앱 시작 때 다시 받아 옴
      return null;
    }
  }, []);

  const value = useMemo(
    () => ({ status, user, signIn, signOut, retry, reloadUser }),
    [status, user, signIn, signOut, retry, reloadUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth는 AuthProvider 안에서만 사용 가능");
  return value;
}
