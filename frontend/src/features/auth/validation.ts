// 가입·로그인 입력 검사 (서버도 다시 검사함)

export const isStudentId = (v: string) => /^\d{8}$/.test(v);

// 영문·숫자를 섞어 8~64자 (특수문자 허용)
export const PASSWORD_MAX = 64;
export const isValidPassword = (v: string) =>
  v.length >= 8 && v.length <= PASSWORD_MAX && /[A-Za-z]/.test(v) && /\d/.test(v);

// 닉네임: 한글·영문·숫자 2~10자 (공백·특수문자 불가)
export const isValidNickname = (v: string) => /^[가-힣A-Za-z0-9]{2,10}$/.test(v);

export const onlyDigits = (v: string) => v.replace(/[^0-9]/g, "");

export const PASSWORD_RULE = "영문·숫자를 섞어 8자 이상";
