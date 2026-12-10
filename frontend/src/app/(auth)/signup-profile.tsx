import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authApi, type Campus, type Department } from "@/api/auth";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import CheckIcon from "@/assets/icons/check.svg";
import RightIcon from "@/assets/icons/right.svg";
import { Button, CheckRow, Input, Segmented, useToast } from "@/components/ui";
import { AuthFormLayout } from "@/features/auth/components/AuthFormLayout";
import { DepartmentField } from "@/features/auth/components/DepartmentField";
import { DepartmentSheet, MAX_DEPARTMENTS } from "@/features/auth/components/DepartmentSheet";
import { FieldHelper, FieldLabel } from "@/features/auth/components/FieldHelper";
import { authFlow, useAgreedTerms } from "@/features/auth/flowStore";
import { TERMS, type TermId } from "@/features/auth/terms";
import { isValidNickname, isValidPassword, PASSWORD_RULE } from "@/features/auth/validation";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// ON-08 프로필 설정·약관 동의 (Figma 1:933 · 닉네임 중복 1:1099 · 입력 완료 1:1123 · 비밀번호 불일치 39:5979)
// 닉네임은 자동 추천 값으로 채우고(중복 없는 값이라 확인 완료 상태), 바꾸면 [중복 확인]을 다시 눌러야 함

type NicknameState = "unchecked" | "checking" | "available" | "taken" | "invalid";

const CAMPUS_OPTIONS = [
  { value: "SUJEONG", label: "돈암수정" },
  { value: "UNJEONG", label: "운정그린" },
] as const;

export default function SignupProfileScreen() {
  const c = useColors();
  const toast = useToast();
  const { signIn } = useAuth();
  const agreed = useAgreedTerms();

  const [nickname, setNickname] = useState("");
  const [nicknameState, setNicknameState] = useState<NicknameState>("unchecked");
  const nicknameEdited = useRef(false);
  const [password, setPassword] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [campus, setCampus] = useState<Campus>("SUJEONG");
  const [submitting, setSubmitting] = useState(false);

  // 가입 토큰 없이 들어오면(웹 새로 고침 등) 처음으로
  useEffect(() => {
    if (!authFlow.get().verifiedToken) router.replace("/signup-email");
  }, []);

  useEffect(() => {
    let cancelled = false;
    authApi
      .getNicknameSuggestion()
      .then(({ nickname: suggested }) => {
        if (cancelled || nicknameEdited.current) return;
        setNickname(suggested);
        setNicknameState("available");
      })
      .catch(() => {});
    authApi
      .getDepartments()
      .then(({ items }) => !cancelled && setDepartments(items))
      .catch(() => !cancelled && toast.show("학과 목록을 불러오지 못했어요", { bottomOffset: 104 }));
    return () => {
      cancelled = true;
    };
  }, [toast]);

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
      toast.show(e instanceof ApiError ? e.message : "잠시 후 다시 시도해 주세요", { bottomOffset: 104 });
    }
  };

  const passwordValid = isValidPassword(password);
  const passwordError = passwordTouched && password.length > 0 && !passwordValid;
  const confirmMatches = confirm.length > 0 && confirm === password;
  const confirmError = confirm.length > 0 && confirm !== password;
  const allAgreed = TERMS.every((t) => agreed[t.id]);

  const canSubmit =
    nicknameState === "available" &&
    passwordValid &&
    confirmMatches &&
    selected.length > 0 &&
    allAgreed &&
    !submitting;

  const setAll = (value: boolean) =>
    authFlow.setAgreed(Object.fromEntries(TERMS.map((t) => [t.id, value])) as Record<TermId, boolean>);

  const submit = async () => {
    const { verifiedToken } = authFlow.get();
    if (!verifiedToken) return;
    setSubmitting(true);
    try {
      const { user, ...tokens } = await authApi.signup({
        verifiedToken,
        password,
        nickname,
        departments: selected,
        campus,
        agreedTerms: true,
      });
      authFlow.clear();
      await signIn(tokens, { user });
      toast.show("가입을 마쳤어요. 반가워요!", { bottomOffset: 104 });
    } catch (e) {
      setSubmitting(false);
      if (e instanceof ApiError && e.code === "ALREADY_EXISTS") {
        setNicknameState("taken");
      } else if (e instanceof ApiError && (e.status === 401 || e.code === "CODE_EXPIRED")) {
        toast.show("인증 시간이 지났어요. 처음부터 다시 해 주세요", { bottomOffset: 104 });
        router.dismissTo("/signup-email");
      } else {
        toast.show(e instanceof ApiError ? e.message : "잠시 후 다시 시도해 주세요", { bottomOffset: 104 });
      }
    }
  };

  const nicknameHelper: Record<NicknameState, { text?: string; error?: boolean }> = {
    unchecked: {},
    checking: {},
    available: { text: "쓸 수 있는 닉네임이에요" },
    taken: { text: "이미 쓰고 있는 닉네임이에요", error: true },
    invalid: { text: "한글·영문·숫자 2~10자로 입력해 주세요", error: true },
  };

  const selectedLabels = selected.map((code) => ({
    code,
    name: departments.find((d) => d.code === code)?.name ?? code,
  }));

  return (
    <AuthFormLayout appBarTitle="프로필 설정" cta={{ label: "시작하기", onPress: submit, disabled: !canSubmit }}>
      <View style={styles.form}>
        <View style={styles.field}>
          <FieldLabel text="닉네임" />
          <View style={styles.row}>
            <View style={styles.flex}>
              <Input
                value={nickname}
                onChangeText={(v) => {
                  nicknameEdited.current = true;
                  setNickname(v.trim());
                  setNicknameState("unchecked");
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
              disabled={!nickname || nicknameState === "checking"}
            />
          </View>
          <FieldHelper {...nicknameHelper[nicknameState]} />
        </View>

        <Input
          label="비밀번호"
          value={password}
          onChangeText={setPassword}
          onBlur={() => setPasswordTouched(true)}
          placeholder="비밀번호 입력"
          secureTextEntry
          maxLength={64}
          autoCapitalize="none"
          textContentType="newPassword"
          autoComplete="new-password"
          helper={PASSWORD_RULE}
          error={passwordError ? `${PASSWORD_RULE}로 입력해 주세요` : undefined}
        />

        <Input
          label="비밀번호 확인"
          value={confirm}
          onChangeText={setConfirm}
          placeholder="비밀번호 다시 입력"
          secureTextEntry
          maxLength={64}
          autoCapitalize="none"
          textContentType="newPassword"
          autoComplete="new-password"
          helper={confirmMatches ? "비밀번호가 같아요" : undefined}
          error={confirmError ? "비밀번호가 달라요" : undefined}
        />

        <View style={styles.field}>
          <FieldLabel text="학과" />
          <DepartmentField
            labels={selectedLabels}
            onPress={() => setSheetOpen(true)}
            onRemove={(code) => setSelected((s) => s.filter((x) => x !== code))}
          />
          <FieldHelper
            text={`최대 ${MAX_DEPARTMENTS}개까지 고를 수 있어요. 첫 번째 학과가 배지로 보여요`}
          />
        </View>

        <View style={styles.field}>
          <FieldLabel text="주 캠퍼스" />
          <Segmented options={CAMPUS_OPTIONS} value={campus} onChange={setCampus} />
        </View>

        <View>
          <View style={[styles.allAgree, { borderColor: c.border.default }]}>
            <CheckRow label="전체 동의" checked={allAgreed} onCheckedChange={setAll} />
          </View>
          <View style={styles.terms}>
            {TERMS.map((term) => (
              <TermRow
                key={term.id}
                label={term.label}
                checked={agreed[term.id]}
                onToggle={() => authFlow.setAgreed({ ...agreed, [term.id]: !agreed[term.id] })}
                onOpen={() => router.push({ pathname: "/terms/[id]", params: { id: term.id, from: "signup" } })}
              />
            ))}
          </View>
        </View>
      </View>

      <DepartmentSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        departments={departments}
        selected={selected}
        onChange={setSelected}
      />
    </AuthFormLayout>
  );
}

// 약관 한 줄: 체크 표시 + 이름 + 본문 보기(>)
function TermRow({
  label,
  checked,
  onToggle,
  onOpen,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const c = useColors();
  return (
    <View style={styles.termRow}>
      <Pressable
        role="checkbox"
        aria-checked={checked}
        accessibilityLabel={label}
        onPress={onToggle}
        style={styles.termToggle}
      >
        <CheckIcon width={20} height={20} color={checked ? c.icon.brand : c.icon.muted} />
        <Text numberOfLines={1} style={[typography.body214Regular, styles.flex, { color: c.text.secondary }]}>
          {label}
        </Text>
      </Pressable>
      <Pressable role="button" accessibilityLabel={`${label} 보기`} hitSlop={12} onPress={onOpen}>
        <RightIcon width={20} height={20} color={c.icon.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.s20 },
  field: { gap: space.s8 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s8 },
  flex: { flex: 1, minWidth: 0 },
  allAgree: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: space.s16,
    height: 52,
    justifyContent: "center",
  },
  terms: { marginTop: space.s8, paddingLeft: space.s4 },
  termRow: { flexDirection: "row", alignItems: "center", gap: space.s10, height: 46 },
  termToggle: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.s10, alignSelf: "stretch" },
});
