import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError } from "@/api/client";
import { extrasApi, type Keyword } from "@/api/extras";
import BellIcon from "@/assets/icons/bell.svg";
import PlusIcon from "@/assets/icons/plus.svg";
import { AppBar, BottomSheet, Button, Dialog, EmptyState, Input, Spinner, useToast } from "@/components/ui";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import { useRecentSearches } from "@/features/search/recentSearches";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// MY-04 키워드 알림 관리 (Figma 1:6043 · 키워드 없음 1:6416 · 10개 초과 1:6444)
// 입력칸 + [추가] → "총 n/10" → 키워드 줄(최근 맞는 글 사진, 키워드 + 새 글 n, 수정하기·삭제하기, 알림 종 켜고 끄기)
// → 최근 검색어 칩(+ 누르면 바로 등록). 맞는 글 = 제목·태그에 키워드 포함 (띄어쓰기·대소문자 무시)
const KEYWORD_MAX_LENGTH = 20;

export function KeywordsScreen() {
  const c = useColors();
  const toast = useToast();
  const { list: recent } = useRecentSearches();
  const [data, setData] = useState<{ items: Keyword[]; max: number } | null | "error">(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Keyword | null>(null);
  const [editText, setEditText] = useState("");
  const [deleting, setDeleting] = useState<Keyword | null>(null);

  const load = useCallback(() => {
    extrasApi
      .getKeywords()
      .then((r) => setData({ items: r.items, max: r.max }))
      .catch(() => setData((prev) => (prev && prev !== "error" ? prev : "error")));
  }, []);
  useEffect(load, [load]);

  const items = data && data !== "error" ? data.items : [];
  const max = data && data !== "error" ? data.max : 10;
  const full = items.length >= max;

  const errorText = (e: unknown, fallback: string) => {
    const code = e instanceof ApiError ? e.code : null;
    if (code === "ALREADY_EXISTS") return "이미 등록한 키워드예요";
    if (code === "INVALID_STATE") return `키워드는 ${max}개까지 등록할 수 있어요`;
    if (code === "INVALID_INPUT" && e instanceof ApiError) return e.message;
    return fallback;
  };

  const add = async (raw: string) => {
    const k = raw.trim().slice(0, KEYWORD_MAX_LENGTH);
    if (!k || busy) return;
    if (full) {
      toast.show(`키워드는 ${max}개까지 등록할 수 있어요`);
      return;
    }
    setBusy(true);
    try {
      await extrasApi.addKeyword(k);
      setText("");
      toast.show(`"${k}" 키워드를 등록했어요`);
      load();
    } catch (e) {
      toast.show(errorText(e, "키워드를 등록하지 못했어요"));
    }
    setBusy(false);
  };

  const toggle = async (k: Keyword) => {
    const next = !k.enabled;
    setData((prev) =>
      prev && prev !== "error" ? { ...prev, items: prev.items.map((x) => (x.id === k.id ? { ...x, enabled: next } : x)) } : prev,
    );
    try {
      await extrasApi.updateKeyword(k.id, { enabled: next });
      toast.show(next ? `"${k.keyword}" 알림을 켰어요` : `"${k.keyword}" 알림을 껐어요`);
    } catch {
      toast.show("알림 설정을 바꾸지 못했어요");
      load();
    }
  };

  const saveEdit = async () => {
    const k = editing;
    const next = editText.trim().slice(0, KEYWORD_MAX_LENGTH);
    if (!k || !next) return;
    setEditing(null);
    if (next === k.keyword) return;
    try {
      await extrasApi.updateKeyword(k.id, { keyword: next });
      load();
    } catch (e) {
      toast.show(errorText(e, "키워드를 바꾸지 못했어요"));
    }
  };

  const remove = async () => {
    const k = deleting;
    setDeleting(null);
    if (!k) return;
    try {
      await extrasApi.deleteKeyword(k.id);
      setData((prev) => (prev && prev !== "error" ? { ...prev, items: prev.items.filter((x) => x.id !== k.id) } : prev));
      toast.show(`"${k.keyword}" 키워드를 지웠어요`);
    } catch {
      toast.show("키워드를 지우지 못했어요");
    }
  };

  const suggestions = recent.filter((r) => !items.some((k) => k.keyword.replace(/\s/g, "") === r.replace(/\s/g, "")));

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <AppBar title="키워드 알림" />
        <View style={styles.inputRow}>
          <View style={styles.flex}>
            <Input
              value={text}
              onChangeText={setText}
              placeholder="키워드·태그 입력"
              maxLength={KEYWORD_MAX_LENGTH}
              returnKeyType="done"
              onSubmitEditing={() => add(text)}
            />
          </View>
          <Button label="추가" onPress={() => add(text)} disabled={!text.trim() || busy} style={styles.addButton} />
        </View>

        {data === null ? (
          <View style={styles.center}>
            <Spinner />
          </View>
        ) : data === "error" ? (
          <View style={styles.center}>
            <EmptyState title="키워드를 불러오지 못했어요" actionLabel="다시 시도" onActionPress={load} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={[typography.body312Regular, { color: c.text.secondary }]}>
              총 <Text style={{ color: c.text.primary }}>{items.length}</Text>/{max}
            </Text>
            {full ? (
              <Text style={[typography.body312Medium, { color: c.text.danger }]}>
                키워드는 {max}개까지 등록할 수 있어요. 안 쓰는 키워드를 지워 주세요
              </Text>
            ) : null}

            {items.length === 0 ? (
              <View style={styles.empty}>
                <EmptyState
                  icon={BellIcon}
                  title="등록한 키워드가 없어요"
                  description="찾는 물건을 등록하면 새 글이 올라올 때 알려 드려요"
                />
              </View>
            ) : (
              items.map((k) => (
                <View key={k.id} style={styles.row}>
                  <Pressable
                    role="button"
                    accessibilityLabel={k.recentPost ? `${k.recentPost.title} 글 보기` : "맞는 글 없음"}
                    disabled={!k.recentPost}
                    onPress={() =>
                      k.recentPost &&
                      router.push({ pathname: "/posts/[id]", params: { id: String(k.recentPost.id) } })
                    }
                  >
                    <Thumbnail uri={k.recentPost?.thumbnailUrl ?? null} size={64} radius={radius.r8} />
                  </Pressable>
                  <View style={styles.flex}>
                    <View style={styles.titleRow}>
                      <Text numberOfLines={1} style={[typography.title16Bold, styles.shrink, { color: c.text.primary }]}>
                        {k.keyword}
                      </Text>
                      {k.newCount > 0 ? (
                        <View style={[styles.newBadge, { backgroundColor: c.action.danger }]}>
                          <Text style={[typography.body410Medium, { color: c.text.onBrand }]}>새 글 {k.newCount}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text numberOfLines={1} style={[typography.body312Regular, { color: c.text.tertiary }]}>
                      {k.recentPost ? `최근 글 · ${k.recentPost.title}` : "아직 맞는 글이 없어요"}
                    </Text>
                    <View style={styles.links}>
                      <Pressable
                        role="button"
                        hitSlop={6}
                        onPress={() => {
                          setEditText(k.keyword);
                          setEditing(k);
                        }}
                      >
                        <Text style={[typography.body312Medium, styles.underline, { color: c.text.secondary }]}>수정하기</Text>
                      </Pressable>
                      <Pressable role="button" hitSlop={6} onPress={() => setDeleting(k)}>
                        <Text style={[typography.body312Medium, styles.underline, { color: c.text.secondary }]}>삭제하기</Text>
                      </Pressable>
                    </View>
                  </View>
                  <Pressable
                    role="switch"
                    aria-checked={k.enabled}
                    accessibilityLabel={`${k.keyword} 알림`}
                    onPress={() => toggle(k)}
                    style={[
                      styles.bell,
                      { borderColor: c.border.default, backgroundColor: k.enabled ? c.bg.default : c.bg.subtle },
                    ]}
                  >
                    <BellIcon width={20} height={20} color={k.enabled ? c.icon.default : c.icon.muted} />
                  </Pressable>
                </View>
              ))
            )}

            {suggestions.length > 0 ? (
              <View style={styles.recent}>
                <Text style={[typography.title16Bold, { color: c.text.primary }]}>최근 검색어를 키워드로 등록해 보세요</Text>
                <View style={styles.chips}>
                  {suggestions.map((r) => (
                    <Pressable
                      key={r}
                      role="button"
                      accessibilityLabel={`${r} 키워드 등록`}
                      onPress={() => add(r)}
                      style={({ pressed }) => [styles.chip, { borderColor: c.border.default }, pressed && styles.pressed]}
                    >
                      <Text style={[typography.body214Medium, { color: c.text.primary }]}>{r}</Text>
                      <PlusIcon width={14} height={14} color={c.icon.secondary} />
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        )}
      </KeyboardAvoidingView>

      <BottomSheet visible={!!editing} onClose={() => setEditing(null)} title="키워드 수정">
        <View style={styles.sheet}>
          <Input value={editText} onChangeText={setEditText} maxLength={KEYWORD_MAX_LENGTH} autoFocus />
          <Button label="저장" onPress={saveEdit} disabled={!editText.trim()} fullWidth />
        </View>
      </BottomSheet>
      <Dialog
        visible={!!deleting}
        title={`"${deleting?.keyword ?? ""}" 키워드를 지울까요?`}
        body="이 키워드로는 더 이상 알림이 오지 않아요"
        tone="danger"
        cancelLabel="취소"
        confirmLabel="삭제"
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
  underline: { textDecorationLine: "underline" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s24 },
  inputRow: { flexDirection: "row", alignItems: "flex-start", gap: space.s8, paddingHorizontal: space.s24, paddingTop: space.s8 },
  addButton: { height: 52, borderRadius: radius.full, paddingHorizontal: space.s20 },
  content: { paddingHorizontal: space.s24, paddingTop: space.s12, paddingBottom: space.s32, gap: space.s16 },
  empty: { paddingVertical: space.s32 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: space.s12 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.s6 },
  newBadge: { paddingHorizontal: space.s6, paddingVertical: space.s2, borderRadius: radius.full },
  links: { flexDirection: "row", gap: space.s12, marginTop: space.s4 },
  bell: { width: 40, height: 40, borderRadius: radius.r10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  recent: { gap: space.s12, marginTop: space.s12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s4,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: space.s14,
    paddingVertical: space.s8,
  },
  sheet: { gap: space.s16, paddingHorizontal: space.s24, paddingBottom: space.s24 },
});
