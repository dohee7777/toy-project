// 원본: design/tokens/theme.ts 를 복사한 파일.
// 바뀐 점: typography의 fontFamily를 굵기별로 로드한 폰트 이름으로 바꾸고 fontWeight는 뺐어요.
// (Android는 커스텀 폰트에 fontWeight를 주면 굵기가 섞이거나 기본 글꼴로 돌아갈 수 있어서
//  굵기마다 따로 로드한 폰트 이름을 씁니다. 폰트 로드는 src/app/_layout.tsx)
// 색·간격 등 다른 값을 바꿀 때는 design/ 원본과 Figma도 함께 맞춰 주세요.

// 성신 마켓 디자인 토큰 (React Native / Expo)
// 원본: Figma 변수와 텍스트 스타일. 값을 바꿀 때는 Figma 변수와 함께 바꿔 주세요.
// 색은 Light(기본) / Dark 두 모드. 모드별로 같은 이름을 쓰면 됩니다.

export const palette = {
  gray200: "#D9D9D9",
  darkBgDefault: "#151417",
  darkBgSubtle: "#201F24",
  darkBgBrandSubtle: "#2B1862",
  darkBgInverse: "#EEEDF2",
  darkBgDim: "#000000",
  darkBgPlaceholder: "#302E35",
  darkActionPrimary: "#875FF7",
  darkActionPrimaryPressed: "#6C3CF5",
  darkActionSecondaryPressed: "#322B47",
  darkActionDisabled: "#2C2A30",
  darkTextPrimary: "#F3F2F5",
  darkTextSecondary: "#BCB9C3",
  darkTextTertiary: "#8F8C97",
  darkTextDisabled: "#5F5C66",
  darkTextOnBrand: "#FFFFFF",
  darkTextBrand: "#AC91F9",
  darkBorderDefault: "#3C3A42",
  darkBorderDivider: "#28262C",
  darkBorderStrong: "#F3F2F5",
  darkBorderBrand: "#875FF7",
  darkIconDefault: "#F3F2F5",
  darkIconMuted: "#6F6C76",
  darkIconSecondary: "#BCB9C3",
  darkIconBrand: "#AC91F9",
  darkIconOnBrand: "#FFFFFF",
  tintedBgDefault: "#FFFFFF",
  tintedBgSubtle: "#F6F5FA",
  tintedBgBrandSubtle: "#EEE9FE",
  tintedBgInverse: "#312A45",
  tintedBgDim: "#15121F",
  tintedActionPrimary: "#6C3CF5",
  tintedActionPrimaryPressed: "#5C33D0",
  tintedActionSecondaryPressed: "#F1EEF8",
  tintedActionDisabled: "#F2F1F6",
  tintedTextPrimary: "#211B30",
  tintedTextSecondary: "#5C556E",
  tintedTextTertiary: "#766F88",
  tintedTextDisabled: "#A8A3B5",
  tintedTextOnBrand: "#FFFFFF",
  tintedTextBrand: "#5C33D0",
  tintedBorderDefault: "#E2DFE9",
  tintedBorderDivider: "#EFEDF3",
  tintedBorderStrong: "#211B30",
  tintedBorderBrand: "#6C3CF5",
  tintedIconDefault: "#211B30",
  tintedIconMuted: "#A8A3B5",
  tintedIconSecondary: "#5C556E",
  tintedIconBrand: "#6C3CF5",
  tintedIconOnBrand: "#FFFFFF",
  coral50: "#FFEBEF",
  coral400: "#FF5C7A",
  coral600: "#E63E5F",
  darkCoralSubtle: "#3D1A26",
  softblue50: "#E4EBFD",
  softblue100: "#D3DEFB",
  softblue400: "#8CA7F4",
  softblue700: "#4C67D1",
  darkSoftblueSubtle: "#232A45",
  darkSoftblueText: "#AFC2FA",
} as const;

export const colors = {
  light: {
    bg: {
      default: "#FFFFFF",
      subtle: "#F6F5FA",
      brandSubtle: "#E4EBFD",
      dangerSubtle: "#FFEBEF",
      accentSubtle: "#FFEBEF",
      inverse: "#312A45",
      dim: "#15121F",
      placeholder: "#D9D9D9",
    },
    action: {
      primary: "#6C3CF5",
      primaryPressed: "#5C33D0",
      secondary: "#E4EBFD",
      secondaryPressed: "#D3DEFB",
      danger: "#FF5C7A",
      dangerPressed: "#E63E5F",
      disabled: "#F2F1F6",
    },
    text: {
      primary: "#211B30",
      secondary: "#5C556E",
      tertiary: "#766F88",
      disabled: "#A8A3B5",
      onBrand: "#FFFFFF",
      brand: "#5C33D0",
      onSecondary: "#4C67D1",
      danger: "#E63E5F",
      onDanger: "#FFEBEF",
      accent: "#FF5C7A",
    },
    border: {
      default: "#E2DFE9",
      divider: "#EFEDF3",
      strong: "#211B30",
      brand: "#6C3CF5",
      danger: "#FF5C7A",
    },
    icon: {
      default: "#211B30",
      muted: "#A8A3B5",
      secondary: "#5C556E",
      brand: "#6C3CF5",
      onBrand: "#FFFFFF",
      danger: "#FF5C7A",
    },
  },
  dark: {
    bg: {
      default: "#151417",
      subtle: "#201F24",
      brandSubtle: "#2B1862",
      dangerSubtle: "#3D1A26",
      accentSubtle: "#3D1A26",
      inverse: "#EEEDF2",
      dim: "#000000",
      placeholder: "#302E35",
    },
    action: {
      primary: "#875FF7",
      primaryPressed: "#6C3CF5",
      secondary: "#232A45",
      secondaryPressed: "#232A45",
      danger: "#FF5C7A",
      dangerPressed: "#E63E5F",
      disabled: "#2C2A30",
    },
    text: {
      primary: "#F3F2F5",
      secondary: "#BCB9C3",
      tertiary: "#8F8C97",
      disabled: "#5F5C66",
      onBrand: "#FFFFFF",
      brand: "#AC91F9",
      onSecondary: "#AFC2FA",
      danger: "#FF5C7A",
      onDanger: "#FFEBEF",
      accent: "#FF5C7A",
    },
    border: {
      default: "#3C3A42",
      divider: "#28262C",
      strong: "#F3F2F5",
      brand: "#875FF7",
      danger: "#FF5C7A",
    },
    icon: {
      default: "#F3F2F5",
      muted: "#6F6C76",
      secondary: "#BCB9C3",
      brand: "#AC91F9",
      onBrand: "#FFFFFF",
      danger: "#FF5C7A",
    },
  },
} as const;

export const space = {
  s0: 0,
  s2: 2,
  s4: 4,
  s6: 6,
  s8: 8,
  s10: 10,
  s12: 12,
  s14: 14,
  s16: 16,
  s20: 20,
  s24: 24,
  s32: 32,
  s40: 40,
  s48: 48,
} as const;

export const radius = {
  r4: 4,
  r6: 6,
  r8: 8,
  r10: 10,
  r12: 12,
  r16: 16,
  r20: 20,
  full: 999,
} as const;

// src/app/_layout.tsx 의 useFonts 키와 같아야 해요.
export const fonts = {
  regular: "NotoSansKR_400Regular",
  medium: "NotoSansKR_500Medium",
  bold: "NotoSansKR_700Bold",
} as const;

// lineHeight는 px로 환산(글자 크기 x 130% 또는 160%)
export const typography = {
  headline22Bold: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 29,
    letterSpacing: 0,
  },
  title20Bold: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: 0,
  },
  title18Bold: {
    fontFamily: fonts.bold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: 0,
  },
  title16Bold: {
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: 0,
  },
  body116Regular: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 26,
    letterSpacing: 0,
  },
  body116Medium: {
    fontFamily: fonts.medium,
    fontSize: 16,
    lineHeight: 26,
    letterSpacing: 0,
  },
  body214Regular: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 22,
    letterSpacing: 0,
  },
  body214Medium: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 22,
    letterSpacing: 0,
  },
  body214Bold: {
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 22,
    letterSpacing: 0,
  },
  body312Regular: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },
  body312Medium: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },
  body312Bold: {
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },
  body410Regular: {
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0,
  },
  body410Medium: {
    fontFamily: fonts.medium,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0,
  },
  button16Medium: {
    fontFamily: fonts.medium,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: 0,
  },
  button14Medium: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0,
  },
} as const;

export const shadow = {
  floating: {
    shadowColor: "#211A33",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
    elevation: 4,
  },
} as const;

export type ColorScheme = typeof colors.light;
export const theme = { colors, space, radius, typography, shadow, fonts };
export default theme;
