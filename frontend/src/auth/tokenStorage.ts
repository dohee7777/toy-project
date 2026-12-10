import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// 리프레시 토큰·기기 ID 저장
// - iOS·Android: expo-secure-store (키체인·키스토어)
// - 웹: expo-secure-store 미지원이라 localStorage (개발 확인용)
// 자동 로그인을 끄면 리프레시 토큰은 저장하지 않고 앱이 켜져 있는 동안만 메모리에 둠

const REFRESH_TOKEN_KEY = "auth.refreshToken";
const DEVICE_ID_KEY = "auth.deviceId";

const isWeb = Platform.OS === "web";

async function getItem(key: string) {
  if (isWeb) return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string) {
  if (isWeb) {
    globalThis.localStorage?.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string) {
  if (isWeb) {
    globalThis.localStorage?.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

let memoryRefreshToken: string | null = null;
let persist = true;

export const tokenStorage = {
  async getRefreshToken() {
    if (memoryRefreshToken) return memoryRefreshToken;
    memoryRefreshToken = await getItem(REFRESH_TOKEN_KEY);
    return memoryRefreshToken;
  },

  // remember=false: 자동 로그인 끔. 기기에는 남기지 않음
  async setRefreshToken(token: string, remember = persist) {
    persist = remember;
    memoryRefreshToken = token;
    if (remember) await setItem(REFRESH_TOKEN_KEY, token);
    else await deleteItem(REFRESH_TOKEN_KEY);
  },

  async clear() {
    memoryRefreshToken = null;
    persist = true;
    await deleteItem(REFRESH_TOKEN_KEY);
  },

  // 로그인 요청의 deviceId. 처음 한 번 만들어 계속 사용
  async getDeviceId() {
    const saved = await getItem(DEVICE_ID_KEY);
    if (saved) return saved;
    const id = `${Platform.OS}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    await setItem(DEVICE_ID_KEY, id);
    return id;
  },
};
