// 사진 업로드 (CONTRACT.md 3장: 앱이 Cloudinary에 직접 올리고 백엔드에는 주소만 보냄)
// - .env: EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME, EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET (unsigned preset)
// - 이미 올라간 주소(https://)는 그대로 두고, 폰 안의 사진(file:// 등)만 올림
// - 목업 모드에서는 올리지 않고 폰 안 주소를 그대로 돌려줌 (목업 글 상세에서 사진 확인용)

import { isMock } from "./mockFlags";
import { ApiError } from "./client";

const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "";

export type LocalImage = { uri: string; mimeType?: string | null; fileName?: string | null };

export const isRemoteImage = (uri: string) => /^https?:\/\//.test(uri);

async function uploadOne(image: LocalImage): Promise<string> {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new ApiError("NO_UPLOAD_CONFIG", "Cloudinary 설정이 없어요. .env를 확인해 주세요.", 0);
  }
  const form = new FormData();
  const type = image.mimeType ?? "image/jpeg";
  const name = image.fileName ?? `photo.${type.split("/")[1] ?? "jpg"}`;
  // React Native 의 FormData 는 { uri, type, name } 객체로 파일을 보냄
  form.append("file", { uri: image.uri, type, name } as unknown as Blob);
  form.append("upload_preset", UPLOAD_PRESET);

  // fetch(expo/fetch)는 RN 방식 파일 { uri, type, name } 을 못 보내서(Unsupported FormDataPart) XMLHttpRequest 로 올림
  let res: { status: number; body: string };
  try {
    res = await postForm(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, form);
  } catch {
    throw new ApiError("UPLOAD_FAILED", "사진을 올리지 못했어요.", 0);
  }
  let json: { secure_url?: string } | null = null;
  try {
    json = JSON.parse(res.body) as { secure_url?: string };
  } catch {
    json = null;
  }
  if (res.status < 200 || res.status >= 300 || !json?.secure_url) {
    throw new ApiError("UPLOAD_FAILED", "사진을 올리지 못했어요.", res.status);
  }
  return json.secure_url;
}

function postForm(url: string, form: FormData): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.timeout = 60000;
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
    xhr.onerror = () => reject(new Error("network"));
    xhr.ontimeout = () => reject(new Error("timeout"));
    xhr.send(form);
  });
}

// 순서를 유지한 채 한꺼번에 올림. 하나라도 실패하면 전체 실패(작성 내용은 화면에 그대로 남음)
export async function uploadImages(images: LocalImage[]): Promise<string[]> {
  if (isMock("upload")) {
    await new Promise((r) => setTimeout(r, 600));
    return images.map((i) => i.uri);
  }
  return Promise.all(images.map((i) => (isRemoteImage(i.uri) ? Promise.resolve(i.uri) : uploadOne(i))));
}
