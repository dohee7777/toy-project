// 백엔드 API 클라이언트
// - 주소: EXPO_PUBLIC_API_URL (.env). 개발 서버는 ngrok 주소라 바뀔 수 있음.
// - 응답 형식 (CONTRACT.md 0장)
//   성공: { success: true, data }
//   실패: { success: false, code, message }  → ApiError 로 throw, code 로 분기
// - 인증: 액세스 토큰을 Authorization 헤더로 보내고, 401이면 리프레시 토큰으로 한 번 갱신 후 다시 요청
//   (토큰 저장·갱신 로직은 src/auth/AuthProvider.tsx 에서 setRefreshHandler 로 연결)

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

type ApiSuccess<T> = { success: true; data: T };
type ApiFailure = { success: false; code: string; message: string };
type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

// 서버에 닿지 못한 오류 (연결 실패 화면·재시도 안내용)
// ngrok이 꺼져 있으면 JSON 대신 안내 HTML이 와서 INVALID_RESPONSE 가 됨
export function isConnectionError(e: unknown) {
  return (
    e instanceof ApiError &&
    (e.code === "NETWORK_ERROR" || e.code === "INVALID_RESPONSE" || e.code === "NO_API_URL" || e.status >= 500)
  );
}

// 로그인 후 setAccessToken(token), 로그아웃 시 setAccessToken(null)
let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

// 401을 받았을 때 새 액세스 토큰을 받아 오는 함수. 실패하면 null
type RefreshHandler = () => Promise<string | null>;
let refreshHandler: RefreshHandler | null = null;
let refreshing: Promise<string | null> | null = null;

export function setRefreshHandler(handler: RefreshHandler | null) {
  refreshHandler = handler;
}

// 동시에 여러 요청이 401을 받아도 갱신은 한 번만
function refreshOnce() {
  if (!refreshHandler) return Promise.resolve(null);
  refreshing ??= refreshHandler().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

type Query = Record<string, string | number | boolean | null | undefined>;

type RequestOptions = Omit<RequestInit, "body" | "headers"> & {
  body?: unknown;
  query?: Query;
  headers?: Record<string, string>;
  // false: 토큰 없이 보내는 요청(가입·로그인·코드 발송 등). 401이어도 갱신하지 않음
  auth?: boolean;
};

function buildUrl(path: string, query?: Query) {
  const url = `${BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  if (!query) return url;
  const params = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return params ? `${url}?${params}` : url;
}

async function send(path: string, options: RequestOptions, token: string | null) {
  const { body, query, headers, auth: _auth, ...rest } = options;

  const finalHeaders: Record<string, string> = {
    Accept: "application/json",
    "ngrok-skip-browser-warning": "true",
    ...headers,
  };
  if (body !== undefined) finalHeaders["Content-Type"] = "application/json";
  if (token) finalHeaders.Authorization = `Bearer ${token}`;

  try {
    return await fetch(buildUrl(path, query), {
      ...rest,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", "서버에 연결할 수 없어요. 네트워크를 확인해 주세요.", 0);
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!BASE_URL) {
    throw new ApiError("NO_API_URL", "EXPO_PUBLIC_API_URL이 설정되지 않았어요. .env를 확인해 주세요.", 0);
  }

  const useAuth = options.auth !== false;
  let res = await send(path, options, useAuth ? accessToken : null);

  if (res.status === 401 && useAuth && accessToken) {
    const newToken = await refreshOnce();
    if (newToken) res = await send(path, options, newToken);
  }

  let json: ApiResponse<T>;
  try {
    json = await res.json();
  } catch {
    throw new ApiError("INVALID_RESPONSE", `서버 응답을 읽을 수 없어요. (HTTP ${res.status})`, res.status);
  }

  if (!json.success) {
    throw new ApiError(json.code ?? "UNKNOWN_ERROR", json.message ?? "알 수 없는 오류가 발생했어요.", res.status);
  }
  return json.data;
}

export const api = {
  get: <T>(path: string, query?: Query, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "GET", query }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PATCH", body }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "DELETE" }),
};
