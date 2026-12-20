import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { extrasApi, looksLikeIsbn, type Book } from "@/api/extras";
import { BottomSheet, Button, SearchBar, Spinner } from "@/components/ui";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import { won } from "@/features/posts/format";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// ⭐ 책 정보 자동 입력 (BE #49). 시안에 없는 화면이라 기존 바텀시트 모양에 맞춤
// ISBN(10·13자리)이면 GET /books/isbn/{isbn}, 아니면 제목으로 GET /books/search → 고르면 제목·원가를 채움
type Props = { visible: boolean; onClose: () => void; onSelect: (book: Book) => void };

export function BookSheet({ visible, onClose, onSelect }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="책 정보 찾기">
      <Body key={String(visible)} onClose={onClose} onSelect={onSelect} />
    </BottomSheet>
  );
}

type State = { status: "idle" } | { status: "loading" } | { status: "done"; items: Book[] } | { status: "error"; text: string };

function Body({ onClose, onSelect }: Omit<Props, "visible">) {
  const c = useColors();
  const [q, setQ] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });

  const search = async () => {
    const text = q.trim();
    if (!text || state.status === "loading") return;
    setState({ status: "loading" });
    try {
      const items = looksLikeIsbn(text)
        ? [await extrasApi.findBookByIsbn(text.replace(/[-\s]/g, ""))]
        : (await extrasApi.searchBooks(text)).items;
      setState({ status: "done", items });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null;
      if (code === "NOT_FOUND") setState({ status: "done", items: [] });
      else if (code === "INVALID_INPUT") setState({ status: "error", text: "ISBN을 다시 확인해 주세요" });
      else setState({ status: "error", text: "책 정보를 불러오지 못했어요. 직접 입력해 주세요" });
    }
  };

  return (
    <View style={styles.body}>
      <View style={styles.searchRow}>
        <View style={styles.flex}>
          <SearchBar value={q} onChangeText={setQ} placeholder="책 제목 또는 ISBN" onSubmitEditing={search} autoFocus />
        </View>
        <Button size="S" label="검색" disabled={!q.trim()} onPress={search} />
      </View>

      {state.status === "loading" ? (
        <View style={styles.center}>
          <Spinner />
        </View>
      ) : state.status === "error" ? (
        <Text style={[typography.body214Regular, styles.message, { color: c.text.danger }]}>{state.text}</Text>
      ) : state.status === "done" && state.items.length === 0 ? (
        <Text style={[typography.body214Regular, styles.message, { color: c.text.tertiary }]}>
          찾는 책이 없어요. 직접 입력해 주세요
        </Text>
      ) : state.status === "done" ? (
        <FlatList
          data={state.items}
          keyExtractor={(b, i) => `${b.isbn ?? b.title}-${i}`}
          style={styles.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              role="button"
              accessibilityLabel={item.title}
              onPress={() => {
                onSelect(item);
                onClose();
              }}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
            >
              <Thumbnail uri={item.thumbnailUrl} size={48} radius={radius.r4} />
              <View style={styles.flex}>
                <Text numberOfLines={2} style={[typography.body214Medium, { color: c.text.primary }]}>
                  {item.title}
                </Text>
                <Text numberOfLines={1} style={[typography.body312Regular, { color: c.text.tertiary }]}>
                  {[item.authors.join(", "), item.publisher].filter(Boolean).join(" · ")}
                </Text>
                {item.price != null ? (
                  <Text style={[typography.body312Medium, { color: c.text.secondary }]}>정가 {won(item.price)}</Text>
                ) : null}
              </View>
            </Pressable>
          )}
        />
      ) : (
        <Text style={[typography.body214Regular, styles.message, { color: c.text.tertiary }]}>
          고르면 제목과 원가를 채워 드려요
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.s24, paddingTop: space.s8, paddingBottom: space.s16, gap: space.s12 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: space.s8 },
  flex: { flex: 1, minWidth: 0 },
  center: { paddingVertical: space.s32, alignItems: "center" },
  message: { paddingVertical: space.s24, textAlign: "center" },
  list: { maxHeight: 360 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12, paddingVertical: space.s8 },
});
