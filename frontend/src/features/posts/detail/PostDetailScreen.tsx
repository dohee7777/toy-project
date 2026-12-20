import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { chatApi } from "@/api/chat";
import { ApiError } from "@/api/client";
import { exchangeApi, type ExchangeProposalRequest } from "@/api/exchange";
import { postsApi, type PostDetail, type PostStatus } from "@/api/posts";
import BackIcon from "@/assets/icons/back.svg";
import ChatIcon from "@/assets/icons/chat.svg";
import EyeIcon from "@/assets/icons/eye.svg";
import HeartFilledIcon from "@/assets/icons/heart-filled.svg";
import HeartIcon from "@/assets/icons/heart.svg";
import InfoIcon from "@/assets/icons/info.svg";
import MoreIcon from "@/assets/icons/more.svg";
import RightIcon from "@/assets/icons/right.svg";
import { AppBar, Avatar, Badge, Button, Chip, Dialog, EmptyState, Spinner, useToast } from "@/components/ui";
import { ExchangeSheet } from "@/features/exchange/ExchangeSheet";
import { addRecentView } from "@/features/my/recentViews";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { MenuSheet, type MenuItem } from "../components/MenuSheet";
import {
  CAMPUS_NAME,
  CATEGORY_NAME,
  deadlineDays,
  deadlineLabel,
  desiredRentLabel,
  detailPrice,
  isFinished,
  METHOD_LABEL,
  monthDay,
  postedAgo,
  rentDurationLabel,
  STATUS_LABEL,
  statusOptions,
} from "../format";
import { consumePostEdited, patchPost, useLike } from "../postStore";
import { useOtherPostMenu } from "../useOtherPostMenu";
import { PhotoPager } from "./PhotoPager";
import { StatusSheet } from "./StatusSheet";

// PO-01 글 상세 (Figma 1:1475 외 변형 7개, 더보기 1:2154, 하단 버튼 개발 메모 1:2471)
// 한 화면에서 데이터로 나눔: 판매·교환 / 대여 / 나눔 / 대여 중인 판매 글 / 온라인 / 구해요 / 내 글 / 끝난 글
// [채팅하기]·[나눔 신청하기]는 채팅방을 만들거나 열고(POST /chat-rooms) 채팅방으로 이동
// [교환 제안]은 EX-01 바텀시트 → 보내면 채팅방으로 이동
// 작성자 줄을 누르면 PF-01 프로필(내 글이면 MY-06 내 프로필)로 이동, 처분 기한이 있으면 D-n 배지
const BUMP_LIMIT = 5;
// 사진 위에 떠 있는 막대라 iOS 기본 내비게이션 막대 높이(44)로 낮춤 (공통 AppBar는 56)
const HEADER_HEIGHT = 44;
// 상태 표시줄 아래 빈 공간까지 막대로 보고 아이콘을 그 가운데에 두려고 위 여백에서 뺌
const STATUS_OVERLAP = 12;
const PHOTO_FADE = 140;
// 하단 버튼 줄(위 12 + 버튼 48 + 아래 24, 아래는 안전 영역과 겹침) 위로 토스트를 띄울 거리
const TOAST_OFFSET = 12 + 48 + 24 + 16;

type Load = { status: "loading" } | { status: "error"; notFound: boolean } | { status: "ready"; post: PostDetail };

export function PostDetailScreen({ id }: { id: number }) {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    postsApi
      .getPost(id)
      .then((post) => {
        if (!alive) return;
        setLoad({ status: "ready", post });
        // 목록 카드도 최신 값으로 맞춤
        patchPost(id, { isLiked: post.isLiked, likeCount: post.likeCount, status: post.status });
        // 마이 > 최근 본 글
        addRecentView(post);
      })
      .catch((e) => {
        if (alive) setLoad({ status: "error", notFound: e instanceof ApiError && e.code === "NOT_FOUND" });
      });
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  // 글 수정 화면에서 돌아오면 바뀐 내용을 다시 불러옴
  useFocusEffect(
    useCallback(() => {
      if (consumePostEdited(id)) setAttempt((a) => a + 1);
    }, [id]),
  );

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (load.status !== "ready") {
    return (
      <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
        <AppBar onLeadingPress={goBack} />
        <View style={styles.center}>
          {load.status === "loading" ? (
            <Spinner />
          ) : load.notFound ? (
            <EmptyState title="글을 찾을 수 없어요" description="삭제되었거나 마감된 글이에요" />
          ) : (
            <EmptyState
              title="글을 불러오지 못했어요"
              description="잠시 후 다시 시도해 주세요"
              actionLabel="다시 시도"
              onActionPress={() => {
                setLoad({ status: "loading" });
                setAttempt((a) => a + 1);
              }}
            />
          )}
        </View>
      </View>
    );
  }

  return (
    <Detail
      post={load.post}
      width={width}
      onChange={(next) => setLoad({ status: "ready", post: { ...load.post, ...next } })}
      onBack={goBack}
    />
  );
}

type DetailProps = {
  post: PostDetail;
  width: number;
  onChange: (next: Partial<PostDetail>) => void;
  onBack: () => void;
};

function Detail({ post, width, onChange, onBack }: DetailProps) {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const like = useLike(post.id, post);
  const otherMenu = useOtherPostMenu(() => onBack());
  const [myMenuOpen, setMyMenuOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // 사진 아래쪽 흰 그라데이션(140)이 위 막대 밑으로 오면 막대에 배경을 깔고 아이콘을 기본색으로
  const [solidHeader, setSolidHeader] = useState(false);

  const notify = useCallback((text: string) => toast.show(text, { bottomOffset: TOAST_OFFSET }), [toast]);

  // ---- 채팅: 이 글의 채팅방을 만들거나 열고 이동 ----
  const [opening, setOpening] = useState(false);
  const openChat = async () => {
    if (opening) return;
    setOpening(true);
    try {
      const { chatRoomId } = await chatApi.openRoom(post.id);
      router.push({ pathname: "/chats/[id]", params: { id: String(chatRoomId) } });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null;
      if (code === "REVERIFY_REQUIRED") notify("재인증을 마치면 채팅할 수 있어요");
      else if (code === "CHAT_DISABLED") notify("대화할 수 없는 상대예요");
      else notify("채팅방을 열지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setOpening(false);
    }
  };

  // ---- 교환 제안(EX-01): 보내면 서버가 채팅방을 만들거나 열고 제안 카드를 보냄 → 채팅방으로 이동 ----
  const [exchangeOpen, setExchangeOpen] = useState(false);
  const proposeExchange = async (body: ExchangeProposalRequest) => {
    try {
      const { chatRoomId } = await exchangeApi.propose(post.id, body);
      setExchangeOpen(false);
      router.push({ pathname: "/chats/[id]", params: { id: String(chatRoomId) } });
      return true;
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null;
      setExchangeOpen(false);
      if (code === "ALREADY_EXISTS") notify("이미 보낸 교환 제안이 있어요. 채팅방에서 확인해 주세요");
      else if (code === "INVALID_STATE") notify("지금은 교환을 제안할 수 없는 글이에요");
      else if (code === "REVERIFY_REQUIRED") notify("재인증을 마치면 교환을 제안할 수 있어요");
      else if (code === "CHAT_DISABLED") notify("대화할 수 없는 상대예요");
      else notify("교환 제안을 보내지 못했어요. 잠시 후 다시 시도해 주세요");
      return false;
    }
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const solid = e.nativeEvent.contentOffset.y > width - PHOTO_FADE - HEADER_HEIGHT - insets.top;
    if (solid !== solidHeader) setSolidHeader(solid);
  };

  // ---- 내 글: 끌올 · 상태 변경 · 삭제 ----
  const remaining = post.bump?.remainingToday ?? BUMP_LIMIT;

  const bump = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await postsApi.bump(post.id);
      onChange({ bumpedAt: res.bumpedAt, bump: { remainingToday: res.remainingToday, nextAvailableAt: res.nextAvailableAt } });
      patchPost(post.id, { bumpedAt: res.bumpedAt });
      notify(`끌올했어요 · 오늘 남은 끌올 ${res.remainingToday}/${BUMP_LIMIT}`);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null;
      if (code === "BUMP_TOO_SOON") notify("이 글은 24시간 뒤에 다시 끌올할 수 있어요");
      else if (code === "BUMP_LIMIT_EXCEEDED") notify("오늘 끌올을 모두 썼어요");
      else notify("끌올하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  };

  const openStatus = () => {
    if (post.status === "RENTING") notify("대여 중인 글은 반납 확인 뒤에 바뀌어요");
    else setStatusOpen(true);
  };

  const changeStatus = async (status: PostStatus) => {
    setBusy(true);
    try {
      await postsApi.changeStatus(post.id, status);
      onChange({ status });
      patchPost(post.id, { status });
      setStatusOpen(false);
      notify(`상태를 바꿨어요 · ${STATUS_LABEL[status]}`);
    } catch (e) {
      notify(
        e instanceof ApiError && e.code === "INVALID_STATE"
          ? "지금은 이 상태로 바꿀 수 없어요"
          : "상태를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요",
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setDeleteOpen(false);
    setBusy(true);
    try {
      await postsApi.deletePost(post.id);
      patchPost(post.id, { deleted: true });
      toast.show("글을 삭제했어요");
      onBack();
    } catch {
      notify("삭제하지 못했어요. 잠시 후 다시 시도해 주세요");
      setBusy(false);
    }
  };

  const myMenu: MenuItem[] = [
    { label: "끌올", value: `오늘 ${remaining}/${BUMP_LIMIT}`, onPress: bump },
    { label: "글 수정", onPress: () => router.push({ pathname: "/posts/write", params: { editId: String(post.id) } }) },
    { label: "상태 변경", onPress: openStatus },
    { label: "삭제", danger: true, onPress: () => setDeleteOpen(true) },
  ];

  // ---- 표시 값 ----
  const price = detailPrice(post);
  const isOffer = post.direction === "OFFER";
  const linkedRenting = post.linkedPost?.status === "RENTING" ? post.linkedPost : null;
  const methods = [...post.methods, ...(post.linkedPost?.methods ?? [])].filter((m, i, a) => a.indexOf(m) === i);
  const showRentCount = !!post.rent || !!post.linkedPost?.methods.includes("RENT");

  const rentDuration = rentDurationLabel(post);
  const desiredRent = desiredRentLabel(post);
  const conditionNote = post.condition?.note?.trim();
  const deadline = deadlineDays(post.deadline);

  const infoRows: { label: string; value: string; accent?: boolean }[] = [
    { label: "카테고리", value: CATEGORY_NAME[post.category] },
    ...(showRentCount ? [{ label: "대여 이력", value: `${post.rentCount}회`, accent: true }] : []),
    ...(desiredRent ? [{ label: "희망 대여료", value: desiredRent }] : []),
    ...(rentDuration ? [{ label: "대여 기간", value: rentDuration }] : []),
    ...(post.deadline && deadline != null ? [{ label: "처분 기한", value: `${monthDay(post.deadline)}까지` }] : []),
    ...(post.neededDate ? [{ label: "필요한 날짜", value: `${monthDay(post.neededDate)}까지` }] : []),
    ...(!post.isOnline && post.place
      ? [{ label: "거래 장소", value: `${CAMPUS_NAME[post.campus]} · ${post.place.name}` }]
      : []),
    ...(isOffer
      ? [{ label: "거래", value: post.isOnline ? "만나지 않고 거래해요" : "만나서 거래 (캠퍼스 내부)" }]
      : []),
    { label: "작성", value: postedAgo(post) },
  ];

  const Heart = like.isLiked ? HeartFilledIcon : HeartIcon;
  const headerIcon = solidHeader ? c.icon.default : c.icon.onBrand;

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <ScrollView onScroll={onScroll} scrollEventThrottle={32} contentContainerStyle={{ paddingBottom: space.s24 }}>
        <View>
          <PhotoPager urls={post.imageUrls} size={width} />
          <Pressable
            role="button"
            accessibilityLabel={like.isLiked ? "찜 끄기" : "찜하기"}
            accessibilityState={{ selected: like.isLiked }}
            onPress={like.toggle}
            style={styles.likeButton}
          >
            <Heart width={24} height={24} color={like.isLiked ? c.icon.danger : c.icon.onBrand} />
          </Pressable>
        </View>

        <View style={styles.content}>
          {/* 작성자 줄. 작성자를 찾지 못하면(null) "알 수 없는 사용자"로 누를 수 없게 */}
          <Pressable
            role="button"
            accessibilityLabel={post.author ? `${post.author.nickname} 프로필` : "알 수 없는 사용자"}
            disabled={!post.author}
            onPress={() => {
              if (!post.author) return;
              if (post.isMine) router.push("/my/profile");
              else router.push({ pathname: "/users/[id]", params: { id: String(post.author.id) } });
            }}
            style={({ pressed }) => [styles.seller, pressed && { opacity: 0.6 }]}
          >
            <Avatar size={40} />
            <View style={styles.sellerText}>
              <View style={styles.row6}>
                <Text numberOfLines={1} style={[typography.body116Medium, styles.shrink, { color: c.text.primary }]}>
                  {!post.author ? "알 수 없는 사용자" : post.isMine ? `나 (${post.author.nickname})` : post.author.nickname}
                </Text>
                {post.author?.departmentBadge ? <Badge variant="department" label={post.author.departmentBadge} /> : null}
              </View>
              {post.author ? (
                <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
                  거래 완료 {post.author.completedCount}
                </Text>
              ) : null}
            </View>
            {post.author ? <RightIcon width={20} height={20} color={c.icon.secondary} /> : null}
          </Pressable>

          <View style={styles.badges}>
            <Badge label={isOffer ? "내놓아요" : "구해요"} />
            {methods.map((m) => (
              <Badge key={m} variant="neutral" label={METHOD_LABEL[m]} />
            ))}
            {post.isOnline ? <Badge variant="neutral" label="온라인" /> : null}
            <Badge variant="neutral" label={STATUS_LABEL[linkedRenting ? "RENTING" : post.status]} />
            {post.aiWarningIgnored ? <Badge variant="danger" label="AI 경고 무시" /> : null}
            {deadline != null && !isFinished(post.status) ? (
              <Badge variant="danger" label={`처분 ${deadlineLabel(post.deadline)}`} />
            ) : null}
          </View>

          <View style={styles.titleBlock}>
            <Text role="heading" style={[typography.title20Bold, { color: c.text.primary }]}>
              {post.title}
            </Text>
            <View style={styles.statsRow}>
              <Text numberOfLines={1} style={[typography.body214Regular, styles.shrink, { color: c.text.secondary }]}>
                {post.tags.map((t) => `#${t}`).join(" ")}
              </Text>
              <View style={styles.stats}>
                <Stat icon={HeartIcon} value={like.likeCount} label="찜" />
                <Stat icon={ChatIcon} value={post.chatCount} label="채팅" />
                <Stat icon={EyeIcon} value={post.viewCount} label="조회" />
              </View>
            </View>
          </View>

          {linkedRenting ? (
            <Banner
              text={`대여 중이에요\n${linkedRenting.dueDate ? `${monthDay(linkedRenting.dueDate)} ` : ""}반납 뒤 거래해요`}
              actionLabel="대여 글 보기"
              onAction={() => router.push({ pathname: "/posts/[id]", params: { id: String(linkedRenting.id) } })}
            />
          ) : post.isGiveaway && !post.isMine && !isFinished(post.status) ? (
            <Banner text="채팅으로 신청하면 작성자가 받을 사람을 골라요" />
          ) : null}

          {conditionNote && !post.isOnline ? (
            <View style={[styles.box, { backgroundColor: c.bg.subtle }]}>
              <Text style={[typography.body214Bold, { color: c.text.primary }]}>상태</Text>
              <Text style={[typography.body214Regular, { color: c.text.secondary }]}>{conditionNote}</Text>
            </View>
          ) : null}

          {post.wantedTags.length > 0 ? (
            <View style={[styles.box, styles.exchange, { borderColor: c.border.default }]}>
              <Text style={[typography.body214Bold, { color: c.text.primary }]}>교환 원하는 물건</Text>
              <View style={styles.chips}>
                {post.wantedTags.map((t) => (
                  <Chip key={t} label={t} />
                ))}
              </View>
            </View>
          ) : null}

          {post.description ? (
            <Text style={[typography.body116Regular, { color: c.text.primary }]}>{post.description}</Text>
          ) : null}

          <View style={styles.info}>
            {infoRows.map((r) => (
              <View key={r.label} style={styles.infoRow}>
                <Text style={[typography.body214Regular, styles.infoLabel, { color: c.text.tertiary }]}>{r.label}</Text>
                <Text
                  style={[
                    r.accent ? typography.body214Medium : typography.body214Regular,
                    styles.shrink,
                    { color: r.accent ? c.text.onSecondary : c.text.primary },
                  ]}
                >
                  {r.value}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* 위 막대: 사진 위에서는 투명 + 흰 아이콘 */}
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(0, insets.top - STATUS_OVERLAP), height: HEADER_HEIGHT + insets.top },
          solidHeader && { backgroundColor: c.bg.default, borderBottomWidth: 1, borderBottomColor: c.border.divider },
        ]}
      >
        <Pressable role="button" accessibilityLabel="뒤로 가기" hitSlop={12} onPress={onBack}>
          <BackIcon width={24} height={24} color={headerIcon} />
        </Pressable>
        <Pressable
          role="button"
          accessibilityLabel="더보기"
          hitSlop={12}
          onPress={() => (post.isMine ? setMyMenuOpen(true) : otherMenu.open(post))}
        >
          <MoreIcon width={24} height={24} color={headerIcon} />
        </Pressable>
      </View>

      {/* 하단 가격 + 버튼 */}
      <View
        style={[
          styles.actions,
          { backgroundColor: c.bg.default, borderTopColor: c.border.divider, paddingBottom: Math.max(space.s24, insets.bottom) },
        ]}
      >
        <View style={styles.price}>
          <Text numberOfLines={1} style={[typography.title18Bold, { color: c.text.primary }]}>
            {price.main}
          </Text>
          {price.sub ? (
            <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{price.sub}</Text>
          ) : null}
        </View>
        {post.isMine ? (
          <>
            <Button
              variant="secondary"
              label={`끌올 ${remaining}/${BUMP_LIMIT}`}
              onPress={bump}
              disabled={busy || isFinished(post.status)}
              style={styles.button}
            />
            <Button label="상태 변경" onPress={openStatus} disabled={busy} style={styles.button} />
          </>
        ) : isFinished(post.status) ? (
          <Button label={finishedLabel(post.status)} disabled style={[styles.button, styles.grow]} />
        ) : post.isGiveaway ? (
          <Button label="나눔 신청하기" disabled={opening} onPress={openChat} style={styles.button} />
        ) : (
          <>
            {isOffer && post.methods.includes("EXCHANGE") ? (
              <Button variant="secondary" label="교환 제안" onPress={() => setExchangeOpen(true)} style={styles.button} />
            ) : null}
            <Button label="채팅하기" disabled={opening} onPress={openChat} style={styles.button} />
          </>
        )}
      </View>

      <ExchangeSheet
        visible={exchangeOpen}
        postId={post.id}
        wantedTags={post.wantedTags}
        onClose={() => setExchangeOpen(false)}
        onSubmit={proposeExchange}
      />
      {otherMenu.element}
      <MenuSheet visible={myMenuOpen} onClose={() => setMyMenuOpen(false)} title={post.title} items={myMenu} />
      <StatusSheet
        visible={statusOpen}
        onClose={() => setStatusOpen(false)}
        options={statusOptions(post)}
        current={post.status}
        saving={busy}
        onSubmit={changeStatus}
      />
      <Dialog
        visible={deleteOpen}
        title="글을 삭제할까요?"
        body={"삭제한 글은 되돌릴 수 없어요\n진행 중인 채팅은 그대로 남아요"}
        tone="danger"
        cancelLabel="취소"
        confirmLabel="삭제"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={remove}
      />
    </View>
  );
}

function finishedLabel(status: PostStatus) {
  if (status === "SOLD") return "판매가 끝난 글이에요";
  if (status === "CLOSED") return "마감된 글이에요";
  return "거래가 끝난 글이에요";
}

function Stat({ icon: Icon, value, label }: { icon: typeof HeartIcon; value: number; label: string }) {
  const c = useColors();
  return (
    <View style={styles.stat} accessibilityLabel={`${label} ${value}`}>
      <Icon width={16} height={16} color={c.icon.secondary} />
      <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{value}</Text>
    </View>
  );
}

// 안내 배너 (Figma Banner: brandSubtle, 모서리 12, info 20 + Body3/12 Medium + 오른쪽 Body3/12 Bold 링크)
function Banner({ text, actionLabel, onAction }: { text: string; actionLabel?: string; onAction?: () => void }) {
  const c = useColors();
  return (
    <View style={[styles.banner, { backgroundColor: c.bg.brandSubtle }]}>
      <InfoIcon width={20} height={20} color={c.icon.brand} />
      <Text style={[typography.body312Medium, styles.grow, { color: c.text.primary }]}>{text}</Text>
      {actionLabel ? (
        <Pressable role="link" hitSlop={10} onPress={onAction}>
          <Text style={[typography.body312Bold, { color: c.text.onSecondary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: space.s24 },
  shrink: { flexShrink: 1 },
  grow: { flex: 1 },
  likeButton: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(20, 15, 36, 0.45)",
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 17,
  },
  content: { gap: space.s16, paddingHorizontal: space.s24, paddingTop: space.s16 },
  seller: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  sellerText: { flex: 1, minWidth: 0, gap: space.s2 },
  row6: { flexDirection: "row", alignItems: "center", gap: space.s6 },
  badges: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.s4 },
  titleBlock: { gap: 6 },
  statsRow: { flexDirection: "row", alignItems: "flex-start", gap: space.s12 },
  stats: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 3, marginLeft: "auto" },
  stat: { flexDirection: "row", alignItems: "center", gap: 3 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s14,
    paddingVertical: space.s12,
    borderRadius: radius.r12,
  },
  box: { gap: space.s4, paddingHorizontal: space.s16, paddingVertical: space.s14, borderRadius: radius.r12 },
  exchange: { gap: space.s8, borderWidth: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  info: { gap: space.s6 },
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: space.s12 },
  infoLabel: { width: 72 },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingTop: space.s12,
    paddingHorizontal: space.s24,
    borderTopWidth: 1,
  },
  price: { flex: 1, minWidth: 0, gap: space.s2 },
  button: { height: 48 },
});
