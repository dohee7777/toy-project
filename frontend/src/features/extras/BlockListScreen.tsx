import { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { extrasApi, type BlockedUser } from "@/api/extras";
import UserIcon from "@/assets/icons/user.svg";
import { AppBar, Avatar, Button, Dialog, EmptyState, Spinner, useToast } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// MY-05 · 차단 목록 (Figma 1:6591). 설정 → 차단 목록
// 사진 + 닉네임 + [차단 해제] → 확인 후 해제. 해제하면 서로의 글이 다시 보이고 채팅할 수 있음
export function BlockListScreen() {
  const c = useColors();
  const toast = useToast();
  const [items, setItems] = useState<BlockedUser[] | null | "error">(null);
  const [target, setTarget] = useState<BlockedUser | null>(null);

  // 처음 불러오기는 effect 에서, 다시 시도는 비우고 다시 불러옴
  const fetchData = useCallback(() => {
    extrasApi
      .getBlocks()
      .then((r) => setItems(r.items))
      .catch(() => setItems("error"));
  }, []);
  useEffect(fetchData, [fetchData]);
  const load = () => {
    setItems(null);
    fetchData();
  };

  const unblock = async () => {
    const t = target;
    setTarget(null);
    if (!t) return;
    try {
      await extrasApi.unblock(t.userId);
      setItems((prev) => (Array.isArray(prev) ? prev.filter((b) => b.userId !== t.userId) : prev));
      toast.show(`${t.nickname}님 차단을 해제했어요`);
    } catch {
      toast.show("차단을 해제하지 못했어요. 잠시 후 다시 시도해 주세요");
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title="차단 목록" />
      {items === null ? (
        <View style={styles.center}>
          <Spinner />
        </View>
      ) : items === "error" ? (
        <View style={styles.center}>
          <EmptyState title="차단 목록을 불러오지 못했어요" actionLabel="다시 시도" onActionPress={load} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <EmptyState icon={UserIcon} title="차단한 사용자가 없어요" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(b) => String(b.userId)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Avatar size={40} uri={item.profileImageUrl} />
              <Text numberOfLines={1} style={[typography.body116Medium, styles.flex, { color: c.text.primary }]}>
                {item.nickname}
              </Text>
              <Button label="차단 해제" size="S" variant="secondary" onPress={() => setTarget(item)} />
            </View>
          )}
        />
      )}
      <Dialog
        visible={!!target}
        title={`${target?.nickname ?? ""}님 차단을 해제할까요?`}
        body="서로의 글이 다시 보이고 채팅할 수 있어요"
        cancelLabel="취소"
        confirmLabel="해제"
        onCancel={() => setTarget(null)}
        onConfirm={unblock}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s24 },
  list: { paddingHorizontal: space.s24, paddingVertical: space.s8 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12, paddingVertical: space.s12 },
});
