import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SvgProps } from "react-native-svg";

import { isConnectionError } from "@/api/client";
import { myApi, type MyInfo } from "@/api/my";
import BellIcon from "@/assets/icons/bell.svg";
import BoxIcon from "@/assets/icons/box.svg";
import ClockIcon from "@/assets/icons/clock.svg";
import DocIcon from "@/assets/icons/doc.svg";
import HeartIcon from "@/assets/icons/heart.svg";
import RightIcon from "@/assets/icons/right.svg";
import SettingsIcon from "@/assets/icons/settings.svg";
import SwapIcon from "@/assets/icons/swap.svg";
import { Avatar, EmptyState, Segmented, Spinner } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { useRecentViewCount } from "./recentViews";
import { departmentName, useDepartments } from "./useDepartments";

// MY-01 마이 (Figma 1:5946, 구매 탭 1:6785, 재인증 기간 1:6131)
// 연회색 바탕 + 흰 카드. 맨 위 프로필 알약(사진·닉네임·학과 ›) → 내 프로필, 설정·알림 알약
// → 안내 띠(평소: 끌올 팁 / 재인증 기간: 재인증 안내) → 거래 기록(거래 완료·받은 후기·약속 취소)
// → 공강 시간 등록하기 → 판매|구매 칸(판매 = 내 글 관리·판매 내역·대여 관리, 구매 = 찜한 글·구매 내역·최근 본 글)
type Mode = "sell" | "buy";

const MODES = [
  { value: "sell", label: "판매" },
  { value: "buy", label: "구매" },
] as const;

type Load = { status: "loading" } | { status: "error"; offline: boolean } | { status: "ready"; me: MyInfo };

export function MyScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const departments = useDepartments();
  const recentCount = useRecentViewCount();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [mode, setMode] = useState<Mode>("sell");
  const [refreshing, setRefreshing] = useState(false);

  const fetchMe = useCallback(async () => {
    try {
      const me = await myApi.getMe();
      setLoad({ status: "ready", me });
    } catch (e) {
      // 이미 보여 주던 값이 있으면 그대로 둠
      setLoad((prev) => (prev.status === "ready" ? prev : { status: "error", offline: isConnectionError(e) }));
    }
  }, []);

  // 다른 화면(글쓰기·끌올·프로필 수정 등)에서 돌아올 때마다 숫자를 새로 받음
  useFocusEffect(
    useCallback(() => {
      fetchMe();
    }, [fetchMe]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await fetchMe();
    setRefreshing(false);
  };

  const go = (href: Href) => router.push(href);

  if (load.status !== "ready") {
    return (
      <View style={[styles.screen, styles.center, { backgroundColor: c.bg.subtle, paddingTop: insets.top }]}>
        {load.status === "loading" ? (
          <Spinner />
        ) : (
          <EmptyState
            title="내 정보를 불러오지 못했어요"
            description={load.offline ? "네트워크를 확인하고 다시 시도해 주세요" : "잠시 후 다시 시도해 주세요"}
            actionLabel="다시 시도"
            onActionPress={() => {
              setLoad({ status: "loading" });
              fetchMe();
            }}
          />
        )}
      </View>
    );
  }

  const { me } = load;
  const badge = departmentName(departments, me.departments[0]);
  const reverify = me.verifyStatus === "REVERIFY_REQUIRED" || me.isReverifyPeriod;

  const tiles: Tile[] =
    mode === "sell"
      ? [
          { label: "내 글 관리", icon: DocIcon, count: me.counts.myPosts, onPress: () => go("/my/posts") },
          {
            label: "판매 내역",
            icon: SwapIcon,
            count: me.counts.sold,
            onPress: () => go({ pathname: "/my/transactions", params: { tab: "SELL" } }),
          },
          {
            label: "대여 관리",
            icon: BoxIcon,
            count: me.counts.rentManage,
            onPress: () => go({ pathname: "/my/transactions", params: { tab: "RENT" } }),
          },
        ]
      : [
          { label: "찜한 글", icon: HeartIcon, count: me.counts.likes, onPress: () => go("/my/likes") },
          {
            label: "구매 내역",
            icon: SwapIcon,
            count: me.counts.purchases,
            onPress: () => go({ pathname: "/my/transactions", params: { tab: "BUY" } }),
          },
          { label: "최근 본 글", icon: ClockIcon, count: recentCount, onPress: () => go("/my/recent") },
        ];

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.subtle }]}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <View style={styles.header}>
          <Pressable
            role="button"
            accessibilityLabel={`내 프로필, ${me.nickname}${badge ? `, ${badge}` : ""}`}
            onPress={() => go("/my/profile")}
            style={({ pressed }) => [
              styles.pill,
              styles.profilePill,
              { backgroundColor: c.bg.default, borderColor: c.border.default },
              pressed && styles.pressed,
            ]}
          >
            <Avatar size={32} uri={me.profileImageUrl} />
            <Text numberOfLines={1} style={[typography.title16Bold, styles.nickname, { color: c.text.primary }]}>
              {me.nickname}
            </Text>
            {badge ? (
              <View style={[styles.dept, { backgroundColor: c.bg.brandSubtle }]}>
                <Text numberOfLines={1} style={[typography.body312Medium, { color: c.text.onSecondary }]}>
                  {badge}
                </Text>
              </View>
            ) : null}
            <RightIcon width={16} height={16} color={c.icon.secondary} />
          </Pressable>
          <View style={[styles.pill, styles.actionsPill, { backgroundColor: c.bg.default, borderColor: c.border.default }]}>
            <Pressable role="button" accessibilityLabel="설정" hitSlop={8} onPress={() => go("/my/settings")}>
              <SettingsIcon width={24} height={24} color={c.icon.default} />
            </Pressable>
            <Pressable role="button" accessibilityLabel="알림" hitSlop={8} onPress={() => go("/notifications")}>
              <BellIcon width={24} height={24} color={c.icon.default} />
            </Pressable>
          </View>
        </View>

        <View style={styles.content}>
          <Pressable
            role="button"
            onPress={reverify ? () => go("/reverify") : () => go("/my/posts")}
            style={({ pressed }) => [styles.tip, { backgroundColor: c.bg.inverse }, pressed && styles.pressed]}
          >
            <Text style={[typography.body312Bold, { color: c.text.accent }]}>{reverify ? "재인증" : "TIP"}</Text>
            <Text numberOfLines={1} style={[typography.body312Medium, styles.flex, { color: c.text.onBrand }]}>
              {reverify ? "재인증 기간이에요 · 학교 메일로 다시 인증해 주세요" : "끌올은 하루 5번까지 할 수 있어요"}
            </Text>
            <RightIcon width={16} height={16} color={c.text.onBrand} />
          </Pressable>

          <View style={[styles.card, styles.stats, { backgroundColor: c.bg.default }]}>
            <Text role="heading" style={[typography.title18Bold, { color: c.text.primary }]}>
              거래 기록
            </Text>
            <View style={styles.statRow}>
              <Stat label="거래 완료" value={me.completedCount} highlight />
              <View style={[styles.statDivider, { backgroundColor: c.border.divider }]} />
              <Stat label="받은 후기" value={me.reviewCount ?? 0} onPress={() => go("/my/reviews")} />
              <Stat label="약속 취소" value={me.cancelCount} />
            </View>
          </View>

          <Pressable
            role="button"
            onPress={() => go("/timetable")}
            style={({ pressed }) => [styles.card, styles.promo, { backgroundColor: c.bg.default }, pressed && styles.pressed]}
          >
            <View style={[styles.promoIcon, { backgroundColor: c.bg.brandSubtle }]}>
              <ClockIcon width={24} height={24} color={c.icon.brand} />
            </View>
            <View style={styles.flex}>
              <Text style={[typography.body116Medium, { color: c.text.primary }]}>
                {me.freeTimeRegistered ? "공강 시간 관리" : "공강 시간 등록하기"}
              </Text>
              <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
                겹치는 공강에 약속 시간을 추천받아요
              </Text>
            </View>
            <RightIcon width={24} height={24} color={c.icon.secondary} />
          </Pressable>

          <View style={[styles.card, styles.trade, { backgroundColor: c.bg.default }]}>
            <View style={styles.segmented}>
              <Segmented options={MODES} value={mode} onChange={setMode} />
            </View>
            <View style={styles.tiles}>
              {tiles.map((t) => (
                <TileButton key={t.label} {...t} />
              ))}
            </View>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}

// onPress 가 있으면 눌러서 이동 (받은 후기 → MY-06)
function Stat({
  label,
  value,
  highlight,
  onPress,
}: {
  label: string;
  value: number;
  highlight?: boolean;
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      role={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.stat, pressed && styles.pressed]}
      accessibilityLabel={`${label} ${value}`}
    >
      <Text style={[typography.body214Regular, { color: c.text.secondary }]}>{label}</Text>
      <Text style={[typography.title20Bold, { color: highlight ? c.text.onSecondary : c.text.primary }]}>{value}</Text>
    </Pressable>
  );
}

type Tile = { label: string; icon: React.FC<SvgProps>; count: number; onPress: () => void };

function TileButton({ label, icon: Icon, count, onPress }: Tile) {
  const c = useColors();
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${label} ${count}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.tileBox, { backgroundColor: c.bg.subtle }]}>
        <Icon width={24} height={24} color={c.icon.default} />
        <View style={[styles.count, { backgroundColor: c.bg.default, borderColor: c.border.default }]}>
          <Text style={[typography.body312Bold, { color: c.text.primary }]}>{count}</Text>
        </View>
      </View>
      <Text numberOfLines={1} style={[typography.body214Medium, { color: c.text.primary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", padding: space.s24 },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.s8,
    paddingHorizontal: space.s16,
    paddingVertical: space.s10,
  },
  pill: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: radius.full },
  profilePill: { flexShrink: 1, gap: space.s8, paddingLeft: space.s6, paddingRight: space.s12, paddingVertical: space.s6 },
  nickname: { flexShrink: 0, maxWidth: 120 },
  dept: { flexShrink: 1, paddingHorizontal: space.s6, paddingVertical: space.s2, borderRadius: radius.full },
  actionsPill: { gap: space.s16, paddingHorizontal: space.s14, paddingVertical: space.s10 },
  content: { gap: space.s12, paddingHorizontal: space.s16, paddingTop: space.s4, paddingBottom: space.s24 },
  tip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s24,
    paddingVertical: space.s10,
    borderRadius: radius.r12,
  },
  card: { borderRadius: radius.r16 },
  stats: { gap: space.s14, padding: space.s20 },
  statRow: { flexDirection: "row", alignItems: "center" },
  stat: { flex: 1, alignItems: "center", gap: space.s4 },
  statDivider: { width: 1, height: 44 },
  promo: { flexDirection: "row", alignItems: "center", gap: space.s12, padding: space.s16 },
  promoIcon: { width: 40, height: 40, borderRadius: radius.r12, alignItems: "center", justifyContent: "center" },
  trade: { gap: space.s20, padding: space.s20 },
  segmented: { width: 160 },
  tiles: { flexDirection: "row", gap: space.s8 },
  tile: { flex: 1, alignItems: "center", gap: space.s8 },
  tileBox: { width: 64, height: 64, borderRadius: radius.r16, alignItems: "center", justifyContent: "center" },
  count: {
    position: "absolute",
    left: 41,
    top: 48,
    minWidth: 23,
    alignItems: "center",
    paddingHorizontal: space.s6 - 1,
    borderWidth: 1,
    borderRadius: radius.full,
  },
});
