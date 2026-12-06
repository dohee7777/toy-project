# 성신 마켓 개발 전달 자료

디자인 기준: Figma 「성신 마켓 디자인 시안 (배포용)」

| 파일 | 내용 |
|---|---|
| `성신 마켓_개발 전달 문서.pdf` | 정책, 기능 리스트, 화면 흐름, 화면 설계(화면별 구성·상황), 구현 범위 |
| `tokens/theme.ts` | React Native(Expo)용 토큰. `colors.light` / `colors.dark`, `space`, `radius`, `typography`, `shadow` |
| `tokens/tokens.json` | 같은 토큰의 표준 JSON(Design Tokens 형식). 다른 도구로 변환할 때 사용 |
| `icons/*.svg` | 아이콘 38개, 24×24, 색은 `currentColor` |

## 토큰 쓰는 법

```ts
import { colors, space, radius, typography } from "./theme";

const c = colors.light; // 다크 모드면 colors.dark
<View style={{ backgroundColor: c.bg.default, padding: space.s24, borderRadius: radius.r12 }}>
  <Text style={[typography.body116Regular, { color: c.text.primary }]}>...</Text>
</View>
```

- 색 이름은 Figma 변수 이름과 같아요. 예: Figma `color/text/on-secondary` → `colors.light.text.onSecondary`
- 글자 스타일 이름도 Figma와 같아요. 예: `Body1/16 Regular` → `typography.body116Regular`
- 글꼴: Figma 시안은 Noto Sans KR로 만들었어요(앱에서 Pretendard로 바꿀 경우 `fontFamily`만 바꾸면 됨)
- 그림자: 하단 탭 바 같은 떠 있는 요소에 `shadow.floating`

## 아이콘

Google Material Symbols Rounded(굵기 400, 채움 0)를 24×24로 내보낸 파일이에요. 별점의 채운 별(`star-filled`)만 채움 1이에요.
크기는 16 / 20 / 24 / 32 네 단계로 써요(작은 메타 16, 입력칸·목록 20, 기본 24, 빈 상태 32).
`react-native-svg` + `react-native-svg-transformer`로 불러오면 `color`(currentColor)로 색을 바꿀 수 있어요.

| 이름 | Material 이름 | 이름 | Material 이름 |
|---|---|---|---|
| back | arrow_back_ios_new | swap | swap_horiz |
| close | close | edit | edit |
| search | search | trash | delete |
| bell | notifications | mail | mail |
| more | more_vert | info | info |
| down / up | keyboard_arrow_down / up | heart | favorite |
| right | chevron_right | lock | lock |
| plus | add | sparkle | auto_awesome |
| camera | photo_camera | crop | crop |
| home | home | rotate | rotate_right |
| chat | chat_bubble | star / star-filled | star (채움 0 / 1) |
| user | person | eye | visibility |
| send | send | clock | schedule |
| check | check | calendar | calendar_today |
| alert | error | pin | location_on |
| filter | filter_list | image | image |
| wifi | wifi_off | doc | description |
| box | inventory_2 | settings | settings |
