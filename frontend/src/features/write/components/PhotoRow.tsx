import { Image } from "expo-image";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import type { LocalImage } from "@/api/upload";
import CameraIcon from "@/assets/icons/camera.svg";
import CloseIcon from "@/assets/icons/close.svg";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { MAX_PHOTOS } from "../form";

// Figma "Photo slot" (1:748). 72×72, 모서리 6, 간격 8
// Add: 흰 바탕 + 테두리 + 카메라 24 + "n/5"(Body3/12 tertiary) / Photo: 사진 + 오른쪽 위 × (20, bg.inverse)
// Cover: 첫 사진. 아래에 "대표" 띠(bg.inverse, Body4/10 Medium 흰 글씨)
// × 는 확인 없이 바로 삭제. 대표가 아닌 사진을 누르면 그 사진이 맨 앞(대표)으로 옴
const SLOT = 72;

type Props = {
  photos: LocalImage[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  // 없으면 대표 사진 없이 첨부만 (MY-07 문의하기 캡처 첨부)
  onMakeCover?: (index: number) => void;
  error?: boolean;
};

export function PhotoRow({ photos, onAdd, onRemove, onMakeCover, error }: Props) {
  const hasCover = !!onMakeCover;
  const c = useColors();
  const full = photos.length >= MAX_PHOTOS;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <Pressable
        role="button"
        accessibilityLabel={`사진 추가, ${photos.length}/${MAX_PHOTOS}`}
        disabled={full}
        onPress={onAdd}
        style={({ pressed }) => [
          styles.slot,
          styles.add,
          {
            borderColor: error ? c.border.danger : c.border.default,
            backgroundColor: pressed ? c.bg.subtle : c.bg.default,
            opacity: full ? 0.4 : 1,
          },
        ]}
      >
        <CameraIcon width={24} height={24} color={c.icon.secondary} />
        <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
          {photos.length}/{MAX_PHOTOS}
        </Text>
      </Pressable>

      {photos.map((photo, i) => (
        <View key={`${photo.uri}-${i}`} style={[styles.slot, { backgroundColor: c.bg.placeholder }]}>
          <Pressable
            role="button"
            accessibilityLabel={
              !hasCover ? `${i + 1}번째 사진` : i === 0 ? "대표 사진" : `${i + 1}번째 사진, 눌러서 대표로 설정`
            }
            disabled={!hasCover || i === 0}
            onPress={() => onMakeCover?.(i)}
            style={StyleSheet.absoluteFill}
          >
            <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={100} />
          </Pressable>
          {hasCover && i === 0 ? (
            <View style={[styles.cover, { backgroundColor: c.bg.inverse }]}>
              <Text style={[typography.body410Medium, { color: c.text.onBrand }]}>대표</Text>
            </View>
          ) : null}
          <Pressable
            role="button"
            accessibilityLabel={`${i + 1}번째 사진 삭제`}
            hitSlop={6}
            onPress={() => onRemove(i)}
            style={[styles.remove, { backgroundColor: c.bg.inverse }]}
          >
            <CloseIcon width={16} height={16} color={c.icon.onBrand} />
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.s8 },
  slot: { width: SLOT, height: SLOT, borderRadius: radius.r6, overflow: "hidden" },
  add: { borderWidth: 1, alignItems: "center", justifyContent: "center", gap: space.s2 },
  remove: {
    position: "absolute",
    top: 4,
    left: 48,
    width: 20,
    height: 20,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  cover: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", paddingVertical: space.s2 },
});
