import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { authApi, type Campus } from "@/api/auth";
import { ApiError } from "@/api/client";
import { myApi, type MyInfo, type UpdateMeRequest } from "@/api/my";
import { isRemoteImage, uploadImages, type LocalImage } from "@/api/upload";
import CameraIcon from "@/assets/icons/camera.svg";
import ImageIcon from "@/assets/icons/image.svg";
import TrashIcon from "@/assets/icons/trash.svg";
import { useAuth } from "@/auth/AuthProvider";
import { Avatar, Button, EmptyState, Input, Segmented, Spinner, useToast } from "@/components/ui";
import { AuthFormLayout } from "@/features/auth/components/AuthFormLayout";
import { DepartmentField } from "@/features/auth/components/DepartmentField";
import { DepartmentSheet, MAX_DEPARTMENTS } from "@/features/auth/components/DepartmentSheet";
import { FieldHelper, FieldLabel } from "@/features/auth/components/FieldHelper";
import { isValidNickname } from "@/features/auth/validation";
import { MenuSheet, type MenuItem } from "@/features/posts/components/MenuSheet";
import { radius, space } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { findDepartment, useDepartments } from "./useDepartments";

// MY-01 · 프로필 수정 (Figma 1:6189, 프로필 사진 변경 바텀시트 1:6843)
// 사진(88, 오른쪽 아래 카메라) → 앨범에서 선택 / 카메라로 찍기 / 사진 지우기
// 닉네임(바꾸면 [중복 확인] 필요) · 학과(최대 3개, 첫 번째가 배지) · 주 캠퍼스 → [저장]
// 한 줄 소개는 Figma 수정 화면에 없지만 내 프로필(피드)에 보여서 칸을 추가함 (PATCH /users/me bio, 100자)
// 바뀐 값만 보냄. 새 사진은 Cloudinary에 올린 뒤 주소만 보냄
type NicknameState = "same" | "unchecked" | "checking" | "available" | "taken" | "invalid";

const CAMPUS_OPTIONS = [
  { value: "SUJEONG", label: "돈암수정" },
  { value: "UNJEONG", label: "운정그린" },
] as const;

const BIO_MAX = 100;
const BOTTOM_TOAST = 104;

export function ProfileEditScreen() {
  const toast = useToast();
  const [me, setMe] = useState<MyInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    myApi
      .getMe()
      .then((m) => alive && setMe(m))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [attempt, toast]);

  if (!me) {
    return (
      <AuthFormLayout appBarTitle="프로필 수정" cta={{ label: "저장", onPress: () => {}, disabled: true }}>
        <View style={styles.center}>
          {failed ? (
            <EmptyState
              title="내 정보를 불러오지 못했어요"
              description="잠시 후 다시 시도해 주세요"
              actionLabel="다시 시도"
              onActionPress={() => {
                setFailed(false);
                setAttempt((a) => a + 1);
              }}
            />
          ) : (
            <Spinner />
          )}
        </View>
      </AuthFormLayout>
    );
  }
  return <EditForm me={me} />;
}

function EditForm({ me }: { me: MyInfo }) {
  const c = useColors();
  const toast = useToast();
  const { reloadUser } = useAuth();
  const departments = useDepartments();

  // 사진: null = 없음(지움), LocalImage = 지금 사진 또는 새로 고른 사진
  const [photo, setPhoto] = useState<LocalImage | null>(me.profileImageUrl ? { uri: me.profileImageUrl } : null);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [nickname, setNickname] = useState(me.nickname);
  const [nicknameState, setNicknameState] = useState<NicknameState>("same");
  // 학과는 code 로 다룸 (이름이 와도 목록을 받으면 code 로 바꿈)
  const [selected, setSelected] = useState<string[]>(me.departments);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [campus, setCampus] = useState<Campus>(me.campus);
  const [bio, setBio] = useState(me.bio ?? "");
  const [saving, setSaving] = useState(false);

  const [normalized, setNormalized] = useState(false);
  if (!normalized && departments.length > 0) {
    setNormalized(true);
    setSelected((s) => s.map((v) => findDepartment(departments, v)?.code ?? v));
  }
  const originalCodes = me.departments.map((v) => findDepartment(departments, v)?.code ?? v);

  const notify = (text: string) => toast.show(text, { bottomOffset: BOTTOM_TOAST });

  const pickPhoto = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        notify("설정에서 카메라 권한을 허용해 주세요");
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: [1, 1] };
    const res = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (res.canceled) return;
    const a = res.assets[0];
    setPhoto({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName });
  };

  const photoMenu: MenuItem[] = [
    { label: "앨범에서 선택", icon: ImageIcon, onPress: () => pickPhoto(false) },
    { label: "카메라로 찍기", icon: CameraIcon, onPress: () => pickPhoto(true) },
    ...(photo ? [{ label: "사진 지우기", icon: TrashIcon, danger: true, onPress: () => setPhoto(null) }] : []),
  ];

  const checkNickname = async () => {
    if (!isValidNickname(nickname)) {
      setNicknameState("invalid");
      return;
    }
    setNicknameState("checking");
    try {
      const { available } = await authApi.checkNickname(nickname);
      setNicknameState(available ? "available" : "taken");
    } catch (e) {
      setNicknameState("unchecked");
      notify(e instanceof ApiError ? e.message : "잠시 후 다시 시도해 주세요");
    }
  };

  const photoChanged = (photo?.uri ?? null) !== (me.profileImageUrl ?? null);
  const nicknameChanged = nickname !== me.nickname;
  const deptChanged = selected.join(",") !== originalCodes.join(",");
  const campusChanged = campus !== me.campus;
  const bioChanged = bio.trim() !== (me.bio ?? "");
  const changed = photoChanged || nicknameChanged || deptChanged || campusChanged || bioChanged;
  const nicknameOk = !nicknameChanged || nicknameState === "available";
  const canSave = changed && nicknameOk && selected.length > 0 && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const body: UpdateMeRequest = {};
      if (photoChanged) {
        body.profileImageUrl = photo ? (isRemoteImage(photo.uri) ? photo.uri : (await uploadImages([photo]))[0]) : "";
      }
      if (nicknameChanged) body.nickname = nickname;
      if (deptChanged) body.departments = selected;
      if (campusChanged) body.campus = campus;
      if (bioChanged) body.bio = bio.trim();
      await myApi.updateMe(body);
      await reloadUser();
      toast.show("프로필을 저장했어요");
      router.back();
    } catch (e) {
      setSaving(false);
      const code = e instanceof ApiError ? e.code : null;
      if (code === "ALREADY_EXISTS") setNicknameState("taken");
      else if (code === "UPLOAD_FAILED" || code === "NO_UPLOAD_CONFIG") notify("사진을 올리지 못했어요. 다시 시도해 주세요");
      else notify(e instanceof ApiError && code === "INVALID_INPUT" ? e.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요");
    }
  };

  const nicknameHelper: Record<NicknameState, { text?: string; error?: boolean }> = {
    same: {},
    unchecked: { text: "닉네임을 바꾸면 중복 확인을 해 주세요" },
    checking: {},
    available: { text: "쓸 수 있는 닉네임이에요" },
    taken: { text: "이미 쓰고 있는 닉네임이에요", error: true },
    invalid: { text: "한글·영문·숫자 2~10자로 입력해 주세요", error: true },
  };

  const selectedLabels = selected.map((code) => ({
    code,
    name: findDepartment(departments, code)?.name ?? code,
  }));

  return (
    <AuthFormLayout appBarTitle="프로필 수정" cta={{ label: saving ? "저장 중" : "저장", onPress: save, disabled: !canSave }}>
      <View style={styles.avatarWrap}>
        <Pressable role="button" accessibilityLabel="프로필 사진 바꾸기" onPress={() => setPhotoSheet(true)}>
          <Avatar size={88} uri={photo?.uri} />
          <View style={[styles.camera, { backgroundColor: c.bg.default, borderColor: c.border.default }]}>
            <CameraIcon width={16} height={16} color={c.icon.secondary} />
          </View>
        </Pressable>
      </View>

      <View style={styles.field}>
        <FieldLabel text="닉네임" />
        <View style={styles.row}>
          <View style={styles.flex}>
            <Input
              value={nickname}
              onChangeText={(v) => {
                const next = v.trim();
                setNickname(next);
                setNicknameState(next === me.nickname ? "same" : "unchecked");
              }}
              placeholder="닉네임"
              maxLength={10}
              autoCapitalize="none"
              error={nicknameHelper[nicknameState].error}
            />
          </View>
          <Button
            label="중복 확인"
            variant="secondary"
            onPress={checkNickname}
            disabled={!nicknameChanged || !nickname || nicknameState === "checking" || nicknameState === "available"}
          />
        </View>
        <FieldHelper {...nicknameHelper[nicknameState]} />
      </View>

      <View style={styles.field}>
        <FieldLabel text="학과" />
        <DepartmentField
          labels={selectedLabels}
          onPress={() => setSheetOpen(true)}
          onRemove={(code) => setSelected((s) => s.filter((x) => x !== code))}
        />
        <FieldHelper
          text={
            selected.length === 0
              ? "학과를 하나 이상 골라 주세요"
              : `최대 ${MAX_DEPARTMENTS}개까지 고를 수 있어요\n첫 번째 학과가 배지로 보여요`
          }
          error={selected.length === 0}
        />
      </View>

      <View style={styles.field}>
        <FieldLabel text="주 캠퍼스" />
        <Segmented options={CAMPUS_OPTIONS} value={campus} onChange={setCampus} />
      </View>

      <Input
        label="한 줄 소개 (선택)"
        value={bio}
        onChangeText={setBio}
        placeholder="예: 전공책 위주로 정리하고 있어요"
        maxLength={BIO_MAX}
      />

      <DepartmentSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        departments={departments}
        selected={selected}
        onChange={setSelected}
      />
      <MenuSheet visible={photoSheet} onClose={() => setPhotoSheet(false)} title="프로필 사진" items={photoMenu} />
    </AuthFormLayout>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center", paddingVertical: space.s48 },
  avatarWrap: { alignItems: "center", paddingVertical: space.s8 },
  camera: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  field: { gap: space.s8 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s8 },
  flex: { flex: 1 },
});
