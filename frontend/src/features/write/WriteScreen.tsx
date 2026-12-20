import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/auth/AuthProvider";
import { ApiError } from "@/api/client";
import { postsApi, type BookCondition, type Direction, type Method, type PostDetail } from "@/api/posts";
import { isRemoteImage, uploadImages } from "@/api/upload";
import CalendarIcon from "@/assets/icons/calendar.svg";
import DownIcon from "@/assets/icons/down.svg";
import RightIcon from "@/assets/icons/right.svg";
import SearchIcon from "@/assets/icons/search.svg";
import {
  AppBar,
  Button,
  Chip,
  Dialog,
  EmptyState,
  Input,
  Segmented,
  Spinner,
  Textarea,
  Toggle,
  useToast,
} from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { MenuSheet } from "../posts/components/MenuSheet";
import { CATEGORY_NAME, METHOD_LABEL, monthDay } from "../posts/format";
import { notifyPostEdited, patchPost } from "../posts/postStore";
import { CategorySheet } from "./components/CategorySheet";
import { ChipInput, SuggestChip } from "./components/ChipInput";
import { BookSheet } from "./components/BookSheet";
import { DateSheet } from "./components/DateSheet";
import { PhotoRow } from "./components/PhotoRow";
import { PlaceSheet } from "./components/PlaceSheet";
import { RentPeriodSheet } from "./components/RentPeriodSheet";
import { SelectField } from "./components/SelectField";
import {
  DESCRIPTION_MAX,
  emptyForm,
  FIELD_ORDER,
  formatAmount,
  formFromDetail,
  isDirty,
  isLinkedRent,
  MAX_PHOTOS,
  OFFER_METHODS,
  onlyDigits,
  priceWarning,
  rentPeriodText,
  REQUEST_METHODS,
  TITLE_MAX,
  toCreateRequest,
  toUpdateRequest,
  validate,
  type FieldKey,
  type WriteForm,
} from "./form";
import { prohibitedMessage, useAiSuggest } from "./useAiSuggest";

// WR-01A 글쓰기(내놓아요) 1:3530 · WR-01B 글쓰기(구해요) 1:3590 · WR-03 글 수정 1:3655
// 순서 (Figma 「개발 메모 · 글쓰기」): 글 방향 → 거래 방식 → 사진 → 제목 → 카테고리(교재·도서면 책 상태) → 설명
//   → 태그 → 가격 → 날짜 → 거래 장소. 접는 섹션 없음, 입력칸은 라벨 없이 칸 안 안내 글
// - 필수가 다 차면 [등록하기]가 켜짐. 빈 칸이 있는 채로 누르면 해당 칸을 오류로 표시하고 그 위치로 스크롤
// - 사진은 [등록하기]를 누를 때 한꺼번에 Cloudinary에 올림. 실패하면 다이얼로그 + 다시 시도 (작성 내용 유지)
// - 사진 고르기는 폰 기본 선택창 (명세 11장: "사진 선택은 폰 기본 선택창")
// - ⭐ 처분 기한(내놓아요만), 교재·도서면 책 정보 찾기(ISBN·제목 → 제목·원가 채움)
// - 금지 품목이면 [그래도 등록] → 같은 checkId + ignoreProhibited:true 로 다시 등록 (⭐ AI 경고 무시, BE #51)
// - 태그 검색은 태그 목록 API가 없어 직접 입력
// 글 수정은 글 방향·거래 방식을 바꿀 수 없음 (PATCH /posts/{id} 규칙)

const BOOK_CONDITIONS: { code: BookCondition; label: string }[] = [
  { code: "NO_UNDERLINE", label: "밑줄 없음" },
  { code: "NO_NOTES", label: "필기 없음" },
  { code: "CLEAN_COVER", label: "겉표지 깨끗" },
  { code: "NO_NAME", label: "이름 없음" },
  { code: "NO_DAMAGE", label: "파손 없음" },
];

// 하단 버튼 줄(위 12 + 버튼 52 + 아래 24) 위로 토스트
const TOAST_OFFSET = 12 + 52 + 24 + 16;

type Props = { editId?: number; direction?: Direction; tags?: string[] };

export function WriteScreen({ editId, direction, tags }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const campus = user?.campus ?? "SUJEONG";
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // 글 수정: 상세를 불러와서 칸을 채움
  const [load, setLoad] = useState<"loading" | "error" | "forbidden" | PostDetail>(editId ? "loading" : "error");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!editId) return;
    let alive = true;
    postsApi
      .getPost(editId)
      .then((post) => alive && setLoad(post.isMine ? post : "forbidden"))
      .catch(() => alive && setLoad("error"));
    return () => {
      alive = false;
    };
  }, [editId, attempt]);

  if (!editId) {
    return <Form initial={emptyForm(campus, direction, tags)} onClose={close} />;
  }
  if (typeof load === "object") {
    return <Form initial={formFromDetail(load)} editId={editId} onClose={close} />;
  }
  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
      <AppBar variant="close" title="글 수정" onLeadingPress={close} />
      <View style={styles.center}>
        {load === "loading" ? (
          <Spinner />
        ) : load === "forbidden" ? (
          <EmptyState title="내 글만 수정할 수 있어요" />
        ) : (
          <EmptyState
            title="글을 불러오지 못했어요"
            description="잠시 후 다시 시도해 주세요"
            actionLabel="다시 시도"
            onActionPress={() => {
              setLoad("loading");
              setAttempt((a) => a + 1);
            }}
          />
        )}
      </View>
    </View>
  );
}

type FormProps = { initial: WriteForm; editId?: number; onClose: () => void };

function Form({ initial, editId, onClose }: FormProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const isEdit = editId != null;
  const [form, setForm] = useState(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [sheet, setSheet] = useState<null | "photo" | "category" | "rent" | "place" | "date" | "deadline" | "book">(null);
  const [dialog, setDialog] = useState<null | "upload" | "prohibited" | "leave">(null);
  const [prohibitedText, setProhibitedText] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<null | "upload" | "save">(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // 칸마다 화면 안 세로 위치 (빈 칸으로 스크롤할 때 사용)
  const [positions] = useState<Partial<Record<FieldKey, number>>>(() => ({}));

  const set = <K extends keyof WriteForm>(key: K, value: WriteForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const notify = (text: string) => toast.show(text, { bottomOffset: TOAST_OFFSET });

  const offer = form.direction === "OFFER";
  const has = (m: Method) => form.methods.includes(m);
  const errors = validate(form);
  const complete = Object.keys(errors).length === 0;
  const shown = showErrors ? errors : {};
  const ai = useAiSuggest(form.title, form.description);
  const titleError = shown.title ?? prohibitedMessage(ai.prohibited) ?? undefined;
  const warning = priceWarning(form);

  const mark = (key: FieldKey) => (e: { nativeEvent: { layout: { y: number } } }) => {
    positions[key] = e.nativeEvent.layout.y;
  };

  // ---- 거래 방식 ----
  const setDirection = (d: Direction) => {
    if (d === form.direction) return;
    setForm((f) => ({ ...f, direction: d, methods: d === "OFFER" ? ["SELL"] : ["BUY"], rentPeriod: null, rentPrice: "" }));
  };
  const toggleMethod = (m: Method) => {
    if (isEdit) {
      notify("거래 방식은 바꿀 수 없어요");
      return;
    }
    const order = offer ? OFFER_METHODS : REQUEST_METHODS;
    setForm((f) => {
      const next = f.methods.includes(m) ? f.methods.filter((x) => x !== m) : [...f.methods, m];
      return { ...f, methods: order.filter((x) => next.includes(x)) };
    });
  };

  // ---- 사진 ----
  const pickPhotos = async (camera: boolean) => {
    const left = MAX_PHOTOS - form.photos.length;
    if (left <= 0) return;
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        notify("설정에서 카메라 권한을 허용해 주세요");
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      quality: 0.8,
      ...(camera ? {} : { allowsMultipleSelection: true, selectionLimit: left, orderedSelection: true }),
    };
    const res = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (res.canceled) return;
    const picked = res.assets.slice(0, left).map((a) => ({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }));
    setForm((f) => ({ ...f, photos: [...f.photos, ...picked].slice(0, MAX_PHOTOS) }));
  };
  const removePhoto = (i: number) => set("photos", form.photos.filter((_, idx) => idx !== i));
  const makeCover = (i: number) => {
    const next = [...form.photos];
    const [p] = next.splice(i, 1);
    set("photos", [p, ...next]);
    notify("대표 사진으로 바꿨어요");
  };

  // ---- 등록·수정 ----
  const scrollToFirstError = () => {
    const first = FIELD_ORDER.find((k) => errors[k]);
    const y = first ? positions[first] : undefined;
    if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - space.s16), animated: true });
  };

  const submit = async (ignoreProhibited = false) => {
    if (submitting) return;
    if (!complete) {
      setShowErrors(true);
      scrollToFirstError();
      return;
    }
    setSubmitting(form.photos.some((p) => !isRemoteImage(p.uri)) ? "upload" : "save");
    let urls: string[];
    try {
      urls = await uploadImages(form.photos);
    } catch {
      setSubmitting(null);
      setDialog("upload");
      return;
    }
    // 다시 시도할 때 같은 사진을 또 올리지 않도록 올린 주소로 바꿔 둠
    setForm((f) => ({ ...f, photos: urls.map((uri) => ({ uri })) }));
    setSubmitting("save");
    try {
      if (isEdit) {
        await postsApi.updatePost(editId, toUpdateRequest(form, urls, initial.deadline != null));
        await refreshCard(editId);
        notifyPostEdited(editId);
        toast.show("글을 수정했어요");
        onClose();
      } else {
        const res = await postsApi.createPost({
          ...toCreateRequest(form, urls, ai.checkId),
          ...(ignoreProhibited ? { ignoreProhibited: true } : {}),
        });
        router.replace({
          pathname: "/posts/write-done",
          params: {
            postId: String(res.postId),
            linkedPostId: res.linkedPostId != null ? String(res.linkedPostId) : "",
            direction: form.direction,
          },
        });
      }
    } catch (e) {
      setSubmitting(null);
      const code = e instanceof ApiError ? e.code : null;
      if (code === "PROHIBITED_ITEM") {
        setProhibitedText((e as ApiError).message);
        setDialog("prohibited");
      } else if (
        code === "INVALID_INPUT" ||
        code === "ACCOUNT_SUSPENDED" ||
        code === "ACCOUNT_GRADUATED" ||
        code === "REVERIFY_REQUIRED" ||
        code === "INVALID_STATE"
      ) {
        notify((e as ApiError).message);
      } else {
        notify(isEdit ? "수정하지 못했어요. 잠시 후 다시 시도해 주세요" : "등록하지 못했어요. 잠시 후 다시 시도해 주세요");
      }
    }
  };

  const tryClose = () => (isDirty(form, initial) && !submitting ? setDialog("leave") : onClose());

  // ---- AI 추천 ----
  const suggestedCategory =
    ai.suggestion?.category && ai.suggestion.category !== form.category ? ai.suggestion.category : null;
  const suggestedTags = (ai.suggestion?.tags ?? []).filter((t) => !form.tags.includes(t));

  const amountInput = (key: "sellPrice" | "originalPrice" | "rentPrice" | "buyPrice", placeholder: string, label?: string) => (
    <Input
      label={label}
      value={formatAmount(form[key])}
      onChangeText={(t) => set(key, onlyDigits(t))}
      keyboardType="number-pad"
      placeholder={placeholder}
      suffix="원"
      accessibilityLabel={label ?? placeholder}
    />
  );

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
      <AppBar variant="close" title={isEdit ? "글 수정" : "글쓰기"} onLeadingPress={tryClose} />

      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
      >
        {/* 글 방향 · 거래 방식 */}
        <View style={styles.group} onLayout={mark("methods")}>
          {!isEdit ? (
            <>
              <Label text="글 방향" />
              <Segmented
                options={[
                  { value: "OFFER", label: "내놓아요" },
                  { value: "REQUEST", label: "구해요" },
                ]}
                value={form.direction}
                onChange={setDirection}
              />
            </>
          ) : null}
          <Label text={offer ? "거래 방식 (복수 선택)" : "원하는 방식 (복수 선택)"} />
          <View style={styles.chips}>
            {(offer ? OFFER_METHODS : REQUEST_METHODS).map((m) => (
              <Chip key={m} label={METHOD_LABEL[m]} selected={has(m)} onPress={() => toggleMethod(m)} />
            ))}
          </View>
          {shown.methods ? (
            <Helper text={shown.methods} danger />
          ) : offer ? (
            <Helper text="판매가를 0원으로 하면 나눔으로 표시돼요" />
          ) : null}
        </View>

        {/* 사진 */}
        <View style={styles.group} onLayout={mark("photos")}>
          {!offer ? <Label text="참고 사진 (선택)" /> : null}
          <PhotoRow
            photos={form.photos}
            onAdd={() => setSheet("photo")}
            onRemove={removePhoto}
            onMakeCover={makeCover}
            error={!!shown.photos}
          />
          {shown.photos ? (
            <Helper text={shown.photos} danger />
          ) : offer ? (
            <Helper text="실물 사진 1장 이상 · 최대 5장 · 누르면 대표 사진" />
          ) : null}
        </View>

        {/* 제목 · 카테고리 · 책 상태 */}
        <View style={styles.group}>
          <View onLayout={mark("title")}>
            <Input
              value={form.title}
              onChangeText={(t) => set("title", t)}
              placeholder={offer ? "물건 이름" : "구하는 물건 이름"}
              maxLength={TITLE_MAX}
              error={titleError}
              returnKeyType="done"
            />
          </View>
          <View onLayout={mark("category")} style={styles.group8}>
            <SelectField
              placeholder="카테고리 선택"
              value={form.category ? CATEGORY_NAME[form.category] : null}
              icon={<DownIcon width={20} height={20} color={c.icon.default} />}
              onPress={() => setSheet("category")}
              error={shown.category}
            />
            {suggestedCategory ? (
              <View style={styles.suggestRow}>
                <SuggestChip label={CATEGORY_NAME[suggestedCategory]} onPress={() => set("category", suggestedCategory)} />
              </View>
            ) : null}
          </View>
          {form.category === "BOOK" ? (
            <View style={[styles.box, { backgroundColor: c.bg.subtle }]}>
              <Pressable
                role="button"
                accessibilityLabel="책 정보 찾기"
                onPress={() => setSheet("book")}
                style={({ pressed }) => [styles.bookFind, { borderColor: c.border.default, backgroundColor: c.bg.default }, pressed && { opacity: 0.6 }]}
              >
                <SearchIcon width={20} height={20} color={c.icon.brand} />
                <Text style={[typography.body214Medium, styles.flex, { color: c.text.primary }]}>책 제목·ISBN으로 정보 채우기</Text>
                <RightIcon width={20} height={20} color={c.icon.secondary} />
              </Pressable>
              <Text style={[typography.body214Medium, { color: c.text.secondary }]}>책 상태 (선택)</Text>
              <View style={styles.chips}>
                {BOOK_CONDITIONS.map((b) => (
                  <Chip
                    key={b.code}
                    label={b.label}
                    selected={form.bookConditions.includes(b.code)}
                    onPress={() =>
                      set(
                        "bookConditions",
                        form.bookConditions.includes(b.code)
                          ? form.bookConditions.filter((x) => x !== b.code)
                          : [...form.bookConditions, b.code],
                      )
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>

        {/* 설명 */}
        <View style={styles.group}>
          <Text style={[typography.title16Bold, { color: c.text.primary }]}>설명</Text>
          <Textarea
            value={form.description}
            onChangeText={(t) => set("description", t)}
            placeholder="물건 상태나 거래 관련 내용을 적어 주세요"
            maxLength={DESCRIPTION_MAX}
          />
        </View>

        {/* 태그 */}
        <View style={styles.group8}>
          <ChipInput
            values={form.tags}
            onChange={(next) => set("tags", next)}
            placeholder="태그 입력 · 엔터로 추가"
            hash
            rightIcon={<SearchIcon width={24} height={24} color={c.icon.default} />}
            onLimit={() => notify("태그는 10개까지 달 수 있어요")}
          />
          {suggestedTags.length > 0 ? (
            <View style={styles.suggestRow}>
              {suggestedTags.map((t) => (
                <SuggestChip
                  key={t}
                  label={`#${t} +`}
                  onPress={() =>
                    form.tags.length >= 10 ? notify("태그는 10개까지 달 수 있어요") : set("tags", [...form.tags, t])
                  }
                />
              ))}
            </View>
          ) : null}
        </View>

        {/* 가격 · 조건 */}
        {offer && has("SELL") ? (
          <View style={styles.group8} onLayout={mark("sellPrice")}>
            <View style={styles.half}>
              <View style={styles.flex}>{amountInput("sellPrice", "금액 입력", "판매가")}</View>
              <View style={styles.flex}>{amountInput("originalPrice", "금액 입력", "원가 (선택)")}</View>
            </View>
            {shown.sellPrice ? (
              <Helper text={shown.sellPrice} danger inset />
            ) : form.sellPrice === "0" ? (
              <Helper text="나눔으로 표시돼요" inset />
            ) : warning ? (
              <Helper text={warning} accent inset />
            ) : null}
          </View>
        ) : null}

        {offer && has("EXCHANGE") ? (
          <ChipInput
            values={form.wantedTags}
            onChange={(next) => set("wantedTags", next)}
            placeholder="교환 희망 물품 입력"
            onLimit={() => notify("교환 희망 물품은 10개까지 적을 수 있어요")}
          />
        ) : null}

        {offer && has("RENT") ? (
          <View onLayout={mark("rent")}>
            {isLinkedRent(form) ? (
              <View style={[styles.box, { backgroundColor: c.bg.subtle }]}>
                <View style={styles.toggleRow}>
                  <Text style={[typography.body116Regular, styles.flex, { color: c.text.primary }]}>대여 글도 같이 올리기</Text>
                  <Toggle value accessibilityLabel="대여 글도 같이 올리기" onValueChange={() => toggleMethod("RENT")} />
                </View>
                <View style={[styles.divider, { backgroundColor: c.border.divider }]} />
                <RentRow form={form} onPeriod={() => setSheet("rent")} priceInput={amountInput("rentPrice", "하루 대여료")} />
                {shown.rent ? <Helper text={shown.rent} danger /> : null}
                <Helper text={"같은 사진·정보를 복사해 대여 글이 올라가요.\n두 글은 연결되어 판매·교환이 끝나면 대여 글도 마감돼요."} />
              </View>
            ) : (
              <View style={styles.group8}>
                <RentRow form={form} onPeriod={() => setSheet("rent")} priceInput={amountInput("rentPrice", "하루 대여료")} />
                {shown.rent ? (
                  <Helper text={shown.rent} danger inset />
                ) : form.rentPrice === "0" ? (
                  <Helper text="무료 대여로 표시돼요" inset />
                ) : null}
              </View>
            )}
          </View>
        ) : null}

        {!offer && has("RENT") ? (
          <View style={[styles.box, { backgroundColor: c.bg.subtle }]}>
            <RentRow
              form={form}
              optional
              onPeriod={() => setSheet("rent")}
              priceInput={amountInput("rentPrice", "희망 대여료")}
            />
            {form.rentPrice === "0" ? <Helper text="무료 대여로 표시돼요" inset /> : null}
          </View>
        ) : null}

        {/* 구해요: 희망 가격 · 필요한 날짜 */}
        {!offer ? (
          <View style={styles.group8}>
            {has("BUY") ? amountInput("buyPrice", "희망 가격 (선택)") : null}
            <SelectField
              placeholder="필요한 날짜 (선택)"
              value={form.neededDate ? `${monthDay(form.neededDate)}까지` : null}
              icon={<CalendarIcon width={20} height={20} color={c.icon.default} />}
              onPress={() => setSheet("date")}
            />
          </View>
        ) : null}

        {/* 내놓아요: 처분 기한 (⭐ 선택) */}
        {offer ? (
          <View style={styles.group8}>
            <SelectField
              placeholder="처분 기한 (선택)"
              value={form.deadline ? `${monthDay(form.deadline)}까지 처분` : null}
              icon={<CalendarIcon width={20} height={20} color={c.icon.default} />}
              onPress={() => setSheet("deadline")}
            />
            <Helper text="기한이 가까워지면 홈 '처분 임박'에 보여요" inset />
          </View>
        ) : null}

        {/* 온라인 · 거래 장소 */}
        <View style={styles.group8}>
          {offer ? (
            <>
              <View style={styles.toggleRow}>
                <Text style={[typography.body116Regular, styles.flex, { color: c.text.primary }]}>
                  온라인 상품이에요 (기프티콘·분철 등)
                </Text>
                <Toggle
                  value={form.isOnline}
                  accessibilityLabel="온라인 상품"
                  onValueChange={(v) => set("isOnline", v)}
                />
              </View>
              <View style={[styles.divider, { backgroundColor: c.border.divider }]} />
            </>
          ) : null}
          {!(offer && form.isOnline) ? (
            <SelectField
              placeholder="희망 거래 장소 (캠퍼스 안)"
              value={form.placeName ? `${form.campus === "SUJEONG" ? "돈암수정" : "운정그린"} · ${form.placeName}` : null}
              icon={<DownIcon width={20} height={20} color={c.icon.default} />}
              onPress={() => setSheet("place")}
            />
          ) : null}
        </View>
      </ScrollView>

      {/* 하단 버튼: 필수가 비어 있으면 꺼진 모양이지만 누르면 빈 칸을 알려 줌 */}
      <View style={[styles.cta, { backgroundColor: c.bg.default, paddingBottom: Math.max(space.s24, insets.bottom) }]}>
        <Button
          label={submitting ? (isEdit ? "수정하는 중…" : "등록하는 중…") : isEdit ? "수정 완료" : "등록하기"}
          looksDisabled={!complete}
          disabled={!!submitting}
          onPress={() => submit()}
          fullWidth
        />
      </View>

      {submitting ? (
        <View style={[StyleSheet.absoluteFill, styles.overlay]}>
          <View style={[styles.overlayCard, { backgroundColor: c.bg.default }]}>
            <Spinner />
            <Text style={[typography.body214Medium, { color: c.text.secondary }]}>
              {submitting === "upload" ? "사진을 올리는 중이에요" : isEdit ? "수정하는 중이에요" : "등록하는 중이에요"}
            </Text>
          </View>
        </View>
      ) : null}

      <MenuSheet
        visible={sheet === "photo"}
        onClose={() => setSheet(null)}
        title="사진 추가"
        items={[
          { label: "앨범에서 고르기", onPress: () => pickPhotos(false) },
          { label: "사진 찍기", onPress: () => pickPhotos(true) },
        ]}
      />
      <CategorySheet
        visible={sheet === "category"}
        value={form.category}
        onClose={() => setSheet(null)}
        onSelect={(code) => set("category", code)}
      />
      <RentPeriodSheet
        visible={sheet === "rent"}
        value={form.rentPeriod}
        optional={!offer}
        onClose={() => setSheet(null)}
        onSelect={(v) => set("rentPeriod", v)}
      />
      <PlaceSheet
        visible={sheet === "place"}
        campus={form.campus}
        placeId={form.placeId}
        onClose={() => setSheet(null)}
        onSelect={(p) => setForm((f) => ({ ...f, campus: p.campus, placeId: p.id, placeName: p.name }))}
      />
      <DateSheet
        visible={sheet === "deadline"}
        title="처분 기한"
        value={form.deadline}
        clearLabel="기한 없음"
        maxDays={365}
        onClose={() => setSheet(null)}
        onSelect={(d) => set("deadline", d)}
      />
      <BookSheet
        visible={sheet === "book"}
        onClose={() => setSheet(null)}
        onSelect={(b) => {
          setForm((f) => ({
            ...f,
            title: b.title.slice(0, TITLE_MAX),
            originalPrice: b.price != null ? String(b.price) : f.originalPrice,
          }));
          notify(b.price != null && offer && has("SELL") ? "제목과 원가를 채웠어요" : "제목을 채웠어요");
        }}
      />
      <DateSheet
        visible={sheet === "date"}
        title="필요한 날짜"
        value={form.neededDate}
        clearLabel="날짜 없음"
        onClose={() => setSheet(null)}
        onSelect={(d) => set("neededDate", d)}
      />

      <Dialog
        visible={dialog === "upload"}
        title="사진을 올리지 못했어요"
        body={"네트워크를 확인하고 다시 시도해 주세요\n작성한 내용은 그대로 남아 있어요"}
        cancelLabel="취소"
        confirmLabel="다시 시도"
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          submit();
        }}
      />
      <Dialog
        visible={dialog === "prohibited"}
        title={isEdit ? "등록할 수 없는 물건이에요" : "금지 품목일 수 있어요"}
        body={
          isEdit
            ? `${prohibitedText ?? "교내 거래 금지 품목이에요"}\n내용을 고쳐 주세요`
            : `${prohibitedText ?? "교내 거래 금지 품목이에요"}\n그래도 올리면 글에 "AI 경고 무시"가 표시돼요`
        }
        cancelLabel={isEdit ? undefined : "그래도 등록"}
        onCancel={() => setDialog(null)}
        onSecondaryPress={
          isEdit
            ? undefined
            : () => {
                setDialog(null);
                submit(true);
              }
        }
        confirmLabel="수정하기"
        onConfirm={() => {
          setDialog(null);
          scrollRef.current?.scrollTo({ y: positions.title ?? 0, animated: true });
        }}
      />
      <Dialog
        visible={dialog === "leave"}
        title={isEdit ? "수정을 그만둘까요?" : "글쓰기를 그만둘까요?"}
        body="작성한 내용은 저장되지 않아요"
        cancelLabel="계속 쓰기"
        confirmLabel="나가기"
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          onClose();
        }}
      />
    </View>
  );
}

// 수정한 글의 목록 카드 값도 바로 맞춤
async function refreshCard(id: number) {
  try {
    const d = await postsApi.getPost(id);
    patchPost(id, {
      title: d.title,
      price: d.price,
      isGiveaway: d.isGiveaway,
      thumbnailUrl: d.imageUrls[0] ?? null,
      tags: d.tags,
      campus: d.campus,
      isOnline: d.isOnline,
    });
  } catch {
    // 목록은 다음에 새로 불러올 때 맞춰짐
  }
}

function RentRow({
  form,
  optional,
  onPeriod,
  priceInput,
}: {
  form: WriteForm;
  optional?: boolean;
  onPeriod: () => void;
  priceInput: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={styles.half}>
      <SelectField
        flex
        placeholder={optional ? "기간 (선택)" : "대여 기간"}
        value={form.rentPeriod ? rentPeriodText(form.rentPeriod) : null}
        icon={<DownIcon width={20} height={20} color={c.icon.default} />}
        onPress={onPeriod}
      />
      <View style={styles.flex}>{priceInput}</View>
    </View>
  );
}

function Label({ text }: { text: string }) {
  const c = useColors();
  return <Text style={[typography.body214Medium, { color: c.text.secondary }]}>{text}</Text>;
}

// 칸 아래 안내·오류 (반반 칸은 줄 아래 전체 폭에 왼쪽 정렬로 한 번에)
function Helper({ text, danger, accent, inset }: { text: string; danger?: boolean; accent?: boolean; inset?: boolean }) {
  const c = useColors();
  return (
    <Text
      style={[
        danger ? typography.body214Medium : typography.body214Regular,
        inset && styles.inset,
        { color: danger ? c.text.danger : accent ? c.text.onSecondary : c.text.tertiary },
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: space.s24, paddingTop: space.s8, paddingBottom: space.s40, gap: space.s32 },
  group: { gap: space.s12 },
  group8: { gap: space.s8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  suggestRow: { flexDirection: "row", flexWrap: "wrap", gap: space.s6 },
  box: { gap: space.s12, padding: space.s16, borderRadius: radius.r16 },
  half: { flexDirection: "row", gap: space.s8, alignItems: "flex-end" },
  flex: { flex: 1 },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 44 },
  divider: { height: 1 },
  bookFind: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s12,
    minHeight: 44,
    borderRadius: radius.r12,
    borderWidth: 1,
  },
  inset: { paddingLeft: space.s14 },
  cta: { paddingTop: space.s12, paddingHorizontal: space.s24 },
  overlay: { backgroundColor: "rgba(21, 18, 31, 0.4)", alignItems: "center", justifyContent: "center" },
  overlayCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s12,
    paddingHorizontal: space.s20,
    paddingVertical: space.s16,
    borderRadius: radius.r16,
  },
});
