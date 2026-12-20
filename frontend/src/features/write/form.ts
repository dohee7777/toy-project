import type { Campus } from "@/api/auth";
import type {
  BookCondition,
  CategoryCode,
  CreatePostRequest,
  Direction,
  DurationUnit,
  Method,
  PostDetail,
  UpdatePostRequest,
} from "@/api/posts";
import type { LocalImage } from "@/api/upload";

// 글쓰기(WR-01A·B)·글 수정(WR-03) 입력값과 검증 규칙
// 필수 (Figma 「개발 메모 · 글쓰기」): 내놓아요 = 사진 1장 이상·제목·카테고리·거래 방식 1개 이상·(판매면) 판매가
//                                     (+ 대여면 대여 기간·대여료: 서버 필수값) / 구해요 = 제목·카테고리·원하는 방식 1개 이상
// 길이 제한 (명세 4장): 제목 255자, 태그 1개 20자·최대 10개. 설명은 시안 기준 1000자(서버 5000자)

export const MAX_PHOTOS = 5;
export const TITLE_MAX = 255;
export const DESCRIPTION_MAX = 1000;
export const TAG_MAX_LENGTH = 20;
export const TAG_MAX_COUNT = 10;

export const OFFER_METHODS: Method[] = ["SELL", "RENT", "EXCHANGE"];
export const REQUEST_METHODS: Method[] = ["BUY", "RENT"];

export type RentPeriodValue = { max: number; unit: DurationUnit };

export type WriteForm = {
  direction: Direction;
  methods: Method[];
  photos: LocalImage[];
  title: string;
  category: CategoryCode | null;
  bookConditions: BookCondition[];
  description: string;
  tags: string[];
  // 금액 칸은 입력한 글자 그대로 들고 있음 (숫자만, 빈 칸 = 입력 안 함)
  sellPrice: string;
  originalPrice: string;
  wantedTags: string[];
  // 대여 기간: 시안은 "최대 빌려줄 수 있는 기간"만 고름 → 최소는 1
  rentPeriod: RentPeriodValue | null;
  rentPrice: string;
  buyPrice: string;
  neededDate: string | null;
  // ⭐ 처분 기한 (내놓아요만, 오늘~1년). 수정에서 지우면 removeDeadline 으로 보냄
  deadline: string | null;
  isOnline: boolean;
  campus: Campus;
  placeId: number | null;
  placeName: string | null;
  // 이미 있던 물건 상태 메모 (글쓰기 화면에는 입력칸이 없어서 수정할 때 그대로 둠)
  conditionNote: string | null;
};

export function emptyForm(campus: Campus, direction: Direction = "OFFER", tags: string[] = []): WriteForm {
  return {
    direction,
    methods: direction === "OFFER" ? ["SELL"] : ["BUY"],
    photos: [],
    title: "",
    category: null,
    bookConditions: [],
    description: "",
    tags,
    sellPrice: "",
    originalPrice: "",
    wantedTags: [],
    rentPeriod: null,
    rentPrice: "",
    buyPrice: "",
    neededDate: null,
    deadline: null,
    isOnline: false,
    campus,
    placeId: null,
    placeName: null,
    conditionNote: null,
  };
}

const toText = (n: number | null | undefined) => (n == null ? "" : String(n));

// 글 수정: 상세 값으로 칸을 채움. 수정은 이 글의 거래 방식만 다룸 (연결된 대여 글은 그 글에서 따로 수정)
export function formFromDetail(d: PostDetail): WriteForm {
  const offer = d.direction === "OFFER";
  const rent = d.rent;
  const hasPeriod = rent?.maxDuration != null && rent.durationUnit != null;
  return {
    direction: d.direction,
    methods: d.methods,
    photos: d.imageUrls.map((uri) => ({ uri })),
    title: d.title,
    category: d.category,
    bookConditions: d.condition?.book ?? [],
    description: d.description ?? "",
    tags: d.tags,
    sellPrice: d.methods.includes("SELL") ? toText(d.price) : "",
    originalPrice: toText(d.originalPrice),
    wantedTags: d.wantedTags,
    rentPeriod: hasPeriod ? { max: rent!.maxDuration!, unit: rent!.durationUnit! } : null,
    rentPrice: offer ? toText(rent?.price) : toText(rent?.desiredPrice),
    buyPrice: d.methods.includes("BUY") ? toText(d.price !== rent?.desiredPrice || rent == null ? d.price : null) : "",
    neededDate: d.neededDate ?? null,
    deadline: offer ? (d.deadline ?? null) : null,
    isOnline: d.isOnline,
    campus: d.campus,
    placeId: d.place?.id ?? null,
    placeName: d.place?.name ?? null,
    conditionNote: d.condition?.note ?? null,
  };
}

export const onlyDigits = (text: string) => text.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "").slice(0, 9);
export const toNumber = (text: string) => (text === "" ? null : Number(text));
export const formatAmount = (text: string) => (text === "" ? "" : Number(text).toLocaleString("ko-KR"));

// 태그 다듬기: 앞의 # 와 양끝 공백 제거, 20자까지 (서버 규칙과 같음)
export function cleanTag(raw: string) {
  let t = raw.trim();
  while (t.startsWith("#")) t = t.slice(1).trim();
  return t.replace(/\|/g, "").slice(0, TAG_MAX_LENGTH);
}

// 판매·교환과 대여를 같이 고른 내놓아요 글 → 대여 글이 따로 생기고 두 글이 연결됨
export const isLinkedRent = (f: WriteForm) =>
  f.direction === "OFFER" && f.methods.includes("RENT") && (f.methods.includes("SELL") || f.methods.includes("EXCHANGE"));

export type FieldKey = "methods" | "photos" | "title" | "category" | "sellPrice" | "rent";
export type FormErrors = Partial<Record<FieldKey, string>>;

// 위에서부터 화면 순서 (빈 칸으로 스크롤할 때 첫 번째를 찾음)
export const FIELD_ORDER: FieldKey[] = ["methods", "photos", "title", "category", "sellPrice", "rent"];

export function validate(f: WriteForm): FormErrors {
  const e: FormErrors = {};
  const offer = f.direction === "OFFER";
  if (f.methods.length === 0) e.methods = offer ? "거래 방식을 1개 이상 골라 주세요" : "원하는 방식을 1개 이상 골라 주세요";
  if (offer && f.photos.length === 0) e.photos = "실물 사진을 1장 이상 올려 주세요";
  if (!f.title.trim()) e.title = "제목을 입력해 주세요";
  if (!f.category) e.category = "카테고리를 골라 주세요";
  if (offer && f.methods.includes("SELL") && f.sellPrice === "") e.sellPrice = "판매가를 입력해 주세요";
  if (offer && f.methods.includes("RENT") && (!f.rentPeriod || f.rentPrice === "")) {
    e.rent = "대여 기간과 대여료를 입력해 주세요";
  }
  return e;
}

// 판매가가 원가보다 비싸면 안내만 (등록은 막지 않음)
export function priceWarning(f: WriteForm) {
  const sell = toNumber(f.sellPrice);
  const original = toNumber(f.originalPrice);
  if (sell != null && original != null && sell > original) return "판매가가 원가보다 높아요. 그대로 올릴 수도 있어요";
  return null;
}

function rentInput(f: WriteForm) {
  const offer = f.direction === "OFFER";
  const period = f.rentPeriod
    ? { minDuration: 1, maxDuration: f.rentPeriod.max, durationUnit: f.rentPeriod.unit }
    : { minDuration: null, maxDuration: null, durationUnit: null };
  return offer ? { price: toNumber(f.rentPrice) ?? 0, ...period } : { desiredPrice: toNumber(f.rentPrice), ...period };
}

// 공통 필드 (등록·수정 모두)
function commonFields(f: WriteForm, imageUrls: string[]) {
  const offer = f.direction === "OFFER";
  const online = offer && f.isOnline;
  return {
    title: f.title.trim(),
    description: f.description,
    category: f.category!,
    tags: f.tags,
    imageUrls,
    campus: f.campus,
    isOnline: online,
    ...(online || f.placeId == null ? {} : { placeId: f.placeId }),
    condition: { note: f.conditionNote, book: f.category === "BOOK" ? f.bookConditions : [] },
  };
}

function methodFields(f: WriteForm) {
  const m = f.methods;
  const offer = f.direction === "OFFER";
  return {
    ...(offer && m.includes("SELL")
      ? { sell: { price: toNumber(f.sellPrice) ?? 0, originalPrice: toNumber(f.originalPrice) } }
      : {}),
    ...(offer && m.includes("EXCHANGE") ? { exchange: { wantedTags: f.wantedTags } } : {}),
    ...(!offer && m.includes("BUY") ? { buy: { desiredPrice: toNumber(f.buyPrice) } } : {}),
    ...(m.includes("RENT") ? { rent: rentInput(f) } : {}),
    ...(!offer ? { neededDate: f.neededDate } : {}),
  };
}

export function toCreateRequest(f: WriteForm, imageUrls: string[], checkId: string | null): CreatePostRequest {
  return {
    direction: f.direction,
    methods: f.methods,
    ...commonFields(f, imageUrls),
    checkId,
    ...methodFields(f),
    ...(f.direction === "OFFER" && f.deadline ? { deadline: f.deadline } : {}),
  };
}

// 수정은 direction·methods 를 빼고 보냄 (같은 값을 다시 보내도 서버는 그대로 저장)
// 처분 기한: 있으면 새 값, 원래 있던 기한을 지웠으면 removeDeadline
export function toUpdateRequest(f: WriteForm, imageUrls: string[], hadDeadline = false): UpdatePostRequest {
  const offer = f.direction === "OFFER";
  return {
    ...commonFields(f, imageUrls),
    ...methodFields(f),
    ...(offer && f.deadline ? { deadline: f.deadline } : offer && hadDeadline ? { removeDeadline: true } : {}),
  };
}

// 나가기 확인용: 처음 값과 달라졌는지
export function isDirty(a: WriteForm, b: WriteForm) {
  return JSON.stringify(a) !== JSON.stringify(b);
}

// "2026-12-20" (한국 날짜 기준)
export function toDateString(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function rentPeriodText(p: RentPeriodValue) {
  const u = p.unit === "HOUR" ? "시간" : "일";
  return p.max === 1 ? `1${u}` : `1${u} ~ ${p.max}${u}`;
}
