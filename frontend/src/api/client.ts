// 백엔드 API 클라이언트
// - 주소: EXPO_PUBLIC_API_URL (.env). 개발 서버는 ngrok 주소라 바뀔 수 있어요.
// - 응답 형식 (CONTRACT.md 0장)
//   성공: { success: true, data }
//   실패: { success: false, code, message }  → ApiError 로 throw, code 로 분기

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

// 로그인 후 setAccessToken(token), 로그아웃 시 setAccessToken(null)
let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

type Query = Record<string, string | number | boolean | null | undefined>;

type RequestOptions = Omit<RequestInit, "body" | "headers"> & {
  body?: unknown;
  query?: Query;
  headers?: Record<string, string>;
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

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!BASE_URL) {
    throw new ApiError("NO_API_URL", "EXPO_PUBLIC_API_URL이 설정되지 않았어요. .env를 확인해 주세요.", 0);
  }

  const { body, query, headers, ...rest } = options;

  const finalHeaders: Record<string, string> = {
    Accept: "application/json",
    "ngrok-skip-browser-warning": "true",
    ...headers,
  };
  if (body !== undefined) finalHeaders["Content-Type"] = "application/json";
  if (accessToken) finalHeaders.Authorization = `Bearer ${accessToken}`;

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      ...rest,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", "서버에 연결할 수 없어요. 네트워크를 확인해 주세요.", 0);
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
