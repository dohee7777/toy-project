import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import type { Campus } from "@/api/auth";
import { postsApi, type Place } from "@/api/posts";
import { BottomSheet, Button, RadioRow, Segmented, Spinner } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// WR-01A · 거래 장소 선택 (바텀시트) 1:4806
// 캠퍼스(돈암수정·운정그린)를 고르고 그 캠퍼스의 장소 하나를 고름 (GET /meta/places)
// 고른 장소의 캠퍼스가 글의 campus 가 됨
type Props = {
  visible: boolean;
  campus: Campus;
  placeId: number | null;
  onClose: () => void;
  onSelect: (place: Place) => void;
};

export function PlaceSheet({ visible, campus, placeId, onClose, onSelect }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="희망 거래 장소">
      <Body key={String(visible)} campus={campus} placeId={placeId} onClose={onClose} onSelect={onSelect} />
    </BottomSheet>
  );
}

// 장소 목록은 앱이 켜져 있는 동안 한 번만 받아 둠
let cache: Place[] | null = null;

function Body({ campus: initialCampus, placeId, onClose, onSelect }: Omit<Props, "visible">) {
  const c = useColors();
  const [places, setPlaces] = useState<Place[] | null>(cache);
  const [failed, setFailed] = useState(false);
  const [campus, setCampus] = useState<Campus>(initialCampus);
  const [selected, setSelected] = useState<number | null>(placeId);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (cache) return;
    let alive = true;
    postsApi
      .getPlaces()
      .then((res) => {
        cache = res.items;
        if (alive) setPlaces(res.items);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const list = (places ?? []).filter((p) => p.campus === campus);
  const picked = places?.find((p) => p.id === selected) ?? null;

  return (
    <View style={styles.body}>
      <Segmented
        options={[
          { value: "SUJEONG", label: "돈암수정" },
          { value: "UNJEONG", label: "운정그린" },
        ]}
        value={campus}
        onChange={setCampus}
      />
      {places ? (
        <ScrollView style={styles.list}>
          {list.map((p) => (
            <RadioRow key={p.id} label={p.name} selected={selected === p.id} onPress={() => setSelected(p.id)} />
          ))}
        </ScrollView>
      ) : failed ? (
        <View style={styles.center}>
          <Text style={[typography.body214Regular, { color: c.text.secondary }]}>장소 목록을 불러오지 못했어요</Text>
          <Button
            size="S"
            variant="secondary"
            label="다시 시도"
            onPress={() => {
              setFailed(false);
              setAttempt((a) => a + 1);
            }}
          />
        </View>
      ) : (
        <View style={styles.center}>
          <Spinner />
        </View>
      )}
      <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>캠퍼스 안 장소만 고를 수 있어요</Text>
      <Button
        label="선택"
        disabled={!picked}
        onPress={() => {
          if (!picked) return;
          onSelect(picked);
          onClose();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.s24, paddingTop: space.s16, gap: space.s12 },
  list: { maxHeight: 320 },
  center: { minHeight: 160, alignItems: "center", justifyContent: "center", gap: space.s12 },
});
