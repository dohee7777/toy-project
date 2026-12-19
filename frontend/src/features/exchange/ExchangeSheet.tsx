import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type TextInputInstance } from "react-native";

import { exchangeApi, type ExchangeCandidate, type ExchangeProposalRequest } from "@/api/exchange";
import { Badge, BottomSheet, Button, Input, Radio, Spinner } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// EX-01 교환 제안 (Figma 1:5242, 기타 선택 1:5763)
// 내 내놓아요 글(판매 중) 목록에서 하나 고르거나, 라디오 달린 기타 입력칸에 직접 적기. 안내 문장 없음
// - 상대 글의 원하는 물건 태그와 겹치는 글(recommended)을 먼저, 아래에 "#태그 일치" 배지
// - 기타 입력칸을 누르면 기타가 선택됨
// - 고를 내 글이 없으면 기타 입력칸만
type Props = {
  visible: boolean;
  postId: number;
  // 상대 글의 원하는 물건 태그 (배지에 쓸 일치 태그 찾기)
  wantedTags: string[];
  onClose: () => void;
  onSubmit: (body: ExchangeProposalRequest) => Promise<boolean>;
};

const OTHER_MAX = 50;

export function ExchangeSheet(props: Props) {
  return (
    <BottomSheet visible={props.visible} onClose={props.onClose} title="교환 제안" maxHeightRatio={0.9}>
      {props.visible ? <Body {...props} /> : null}
    </BottomSheet>
  );
}

type Choice = { type: "post"; id: number } | { type: "other" } | null;

function Body({ postId, wantedTags, onSubmit }: Props) {
  const c = useColors();
  const [items, setItems] = useState<ExchangeCandidate[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [choice, setChoice] = useState<Choice>(null);
  const [other, setOther] = useState("");
  const [saving, setSaving] = useState(false);
  const otherRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    let alive = true;
    exchangeApi
      .getCandidates(postId)
      .then((res) => {
        if (!alive) return;
        // 추천 글 먼저 (서버 순서는 유지)
        const sorted = [...res.items].sort((a, b) => Number(b.recommended) - Number(a.recommended));
        setItems(sorted);
        // 추천 글이 있으면 첫 글을 미리 골라 둠
        if (sorted[0]?.recommended) setChoice((ch) => ch ?? { type: "post", id: sorted[0].id });
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [postId, attempt]);

  if (!items) {
    return (
      <View style={styles.loading}>
        {failed ? (
          <>
            <Text style={[typography.body214Regular, { color: c.text.secondary }]}>내 글 목록을 불러오지 못했어요</Text>
            <Button
              size="S"
              variant="secondary"
              label="다시 시도"
              onPress={() => {
                setFailed(false);
                setAttempt((a) => a + 1);
              }}
            />
          </>
        ) : (
          <Spinner />
        )}
      </View>
    );
  }

  const otherText = other.trim();
  const ready = choice?.type === "post" || (choice?.type === "other" && otherText.length > 0);

  const submit = async () => {
    if (!choice || !ready || saving) return;
    setSaving(true);
    const ok = await onSubmit(choice.type === "post" ? { offeredPostId: choice.id } : { otherItem: otherText });
    if (!ok) setSaving(false);
  };

  const selectOther = () => {
    setChoice({ type: "other" });
    otherRef.current?.focus();
  };

  return (
    <View style={styles.content}>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
        {items.map((p) => {
          const selected = choice?.type === "post" && choice.id === p.id;
          const match = p.recommended ? matchLabel(p, wantedTags) : null;
          return (
            <Pressable
              key={p.id}
              role="radio"
              aria-checked={selected}
              accessibilityLabel={match ? `${p.title}, ${match}` : p.title}
              onPress={() => setChoice({ type: "post", id: p.id })}
              style={styles.row}
            >
              <Radio selected={selected} />
              <View style={styles.rowText}>
                <Text numberOfLines={1} style={[typography.body214Medium, { color: c.text.primary }]}>
                  {p.title}
                </Text>
                {match ? (
                  <View style={styles.badge}>
                    <Badge variant="department" label={match} />
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}

        <View style={styles.row}>
          <Pressable
            role="radio"
            aria-checked={choice?.type === "other"}
            accessibilityLabel="기타 직접 입력"
            onPress={selectOther}
            hitSlop={12}
          >
            <Radio selected={choice?.type === "other"} />
          </Pressable>
          <View style={styles.rowText}>
            <Input
              ref={otherRef}
              value={other}
              onChangeText={setOther}
              onFocus={() => setChoice({ type: "other" })}
              placeholder="기타 · 직접 적어 주세요"
              maxLength={OTHER_MAX}
              returnKeyType="done"
              onSubmitEditing={submit}
              accessibilityLabel="기타 물건"
            />
          </View>
        </View>
      </ScrollView>

      <Button label="제안 보내기" disabled={!ready || saving} onPress={submit} />
    </View>
  );
}

// "#자료구조 일치". 서버가 준 matchedTags 첫 태그, 없으면 앱이 직접 비교 (못 찾으면 "원하는 물건과 비슷해요")
function matchLabel(p: ExchangeCandidate, wanted: string[]) {
  const hit = p.matchedTags?.[0] ?? p.tags.find((t) => wanted.includes(t));
  return hit ? `#${hit} 일치` : "원하는 물건과 비슷해요";
}

const styles = StyleSheet.create({
  loading: { height: 200, alignItems: "center", justifyContent: "center", gap: space.s12 },
  // Figma Sheet content: 위 12, 좌우 24, 간격 16 (아래 24는 BottomSheet)
  content: { paddingTop: space.s12, paddingHorizontal: space.s24, gap: space.s16, flexShrink: 1 },
  list: { flexGrow: 0, flexShrink: 1 },
  listContent: { gap: space.s16 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 22 },
  rowText: { flex: 1, minWidth: 0, alignItems: "flex-start" },
  badge: { marginTop: space.s2 },
});
