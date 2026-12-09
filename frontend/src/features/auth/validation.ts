// 가입·로그인 입력 검사 (서버도 다시 검사함)

export const isStudentId = (v: string) => /^\d{8}$/.test(v);

// 영문·숫자를 섞어 8자 이상
export const isValidPassword = (v: string) => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v);

// 닉네임 규칙은 명세에 없어 임시로 한글·영문·숫자 2~10자. 백엔드 확정 후 맞출 것
export const isValidNickname = (v: string) => /^[가-힣A-Za-z0-9]{2,10}$/.test(v);

export const onlyDigits = (v: string) => v.replace(/[^0-9]/g, "");

export const PASSWORD_RULE = "영문·숫자를 섞어 8자 이상";
