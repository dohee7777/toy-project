// 약관 (ON-08 목록, ON-09 본문). 서버 API 없이 앱 고정 문서
// 본문은 아직 없어 Figma 자리 표시 문구 사용. 확정되면 articles 를 채울 것
export type TermId = "service" | "privacy" | "prohibited" | "account";

export type Term = {
  id: TermId;
  // ON-08 목록 문구
  label: string;
  // ON-09 앱 바 제목·본문 제목
  shortTitle: string;
  title: string;
  effectiveDate: string;
  articles: { heading: string; body: string }[];
};

const PLACEHOLDER = "약관 본문이 들어가는 자리예요. 실제 문구는 확정 후 반영";

const article = (heading: string) => ({ heading, body: PLACEHOLDER });

export const TERMS: Term[] = [
  {
    id: "service",
    label: "(필수) 이용약관",
    shortTitle: "이용약관",
    title: "서비스 이용약관",
    effectiveDate: "시행일 2027년 0월 0일",
    articles: [
      article("제1조 (목적)"),
      article("제2조 (용어의 정의)"),
      article("제3조 (이용 대상과 가입)"),
      article("제4조 (재인증과 이용 제한)"),
      article("제5조 (거래 금지 품목)"),
      article("제6조 (계정 양도 금지)"),
      article("제7조 (신고와 이용 정지)"),
    ],
  },
  {
    id: "privacy",
    label: "(필수) 개인정보 처리방침",
    shortTitle: "개인정보 처리방침",
    title: "개인정보 처리방침",
    effectiveDate: "시행일 2027년 0월 0일",
    articles: [article("제1조 (수집하는 개인정보)"), article("제2조 (이용 목적)"), article("제3조 (보관 기간)")],
  },
  {
    id: "prohibited",
    label: "(필수) 거래 금지 품목 안내",
    shortTitle: "거래 금지 품목",
    title: "거래 금지 품목 안내",
    effectiveDate: "시행일 2027년 0월 0일",
    articles: [article("금지 품목"), article("위반 시 조치")],
  },
  {
    id: "account",
    label: "(필수) 계정 양도 금지·재인증 안내",
    shortTitle: "계정 양도 금지·재인증",
    title: "계정 양도 금지·재인증 안내",
    effectiveDate: "시행일 2027년 0월 0일",
    articles: [article("계정 양도 금지"), article("재학생 재인증")],
  },
];

export const findTerm = (id: string) => TERMS.find((t) => t.id === id);
