import { Redirect } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import MoreIcon from "@/assets/icons/more.svg";
import SearchIcon from "@/assets/icons/search.svg";
import {
  AppBar,
  AppBarAction,
  Avatar,
  Badge,
  BottomCta,
  BottomSheet,
  Button,
  CheckRow,
  Checkbox,
  Chip,
  CodeInput,
  Dialog,
  EmptyState,
  Input,
  ListRow,
  Radio,
  RadioRow,
  SearchBar,
  SectionHeader,
  Segmented,
  Spinner,
  TabRow,
  Textarea,
  Toast,
  Toggle,
  useToast,
} from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// 공통 컴포넌트 미리보기 (개발 빌드에서만). 주소: /ui-preview
export default function UiPreviewScreen() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Preview />;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.section}>
      <Text style={[typography.body312Bold, { color: c.text.tertiary }]}>{title}</Text>
      {children}
    </View>
  );
}

function Preview() {
  const c = useColors();
  const toast = useToast();
  const [chips, setChips] = useState(["택배"]);
  const [toggle, setToggle] = useState(true);
  const [radio, setRadio] = useState("a");
  const [agree, setAgree] = useState(true);
  const [email, setEmail] = useState("");
  const [memo, setMemo] = useState("");
  const [query, setQuery] = useState("전공책");
  const [code, setCode] = useState("12");
  const [segment, setSegment] = useState<"give" | "want">("give");
  const [tab, setTab] = useState<"sell" | "done">("sell");
  const [dialog, setDialog] = useState<null | "default" | "danger">(null);
  const [sheet, setSheet] = useState(false);

  const toggleChip = (label: string) =>
    setChips((prev) => (prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]));

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar
        title="컴포넌트 미리보기"
        actions={
          <>
            <AppBarAction icon={SearchIcon} accessibilityLabel="검색" />
            <AppBarAction icon={MoreIcon} accessibilityLabel="더보기" />
          </>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="Button">
          <View style={styles.wrap}>
            <Button label="버튼" />
            <Button label="버튼" variant="secondary" />
            <Button label="버튼" variant="danger" />
            <Button label="버튼" variant="text" />
            <Button label="버튼" disabled />
          </View>
          <View style={styles.wrap}>
            <Button label="버튼" size="S" />
            <Button label="버튼" size="S" variant="secondary" />
            <Button label="버튼" size="S" variant="danger" />
            <Button label="버튼" size="S" variant="text" />
            <Button label="버튼" size="S" disabled />
          </View>
          <Button label="가로로 늘린 버튼" fullWidth />
        </Section>

        <Section title="Chip · Badge">
          <View style={styles.wrap}>
            {["직거래", "택배", "교내 보관함"].map((label) => (
              <Chip key={label} label={label} selected={chips.includes(label)} onPress={() => toggleChip(label)} />
            ))}
            <Chip label="비활성" disabled />
          </View>
          <View style={styles.wrap}>
            <Badge label="내놓아요" />
            <Badge label="직거래" variant="neutral" />
            <Badge label="컴퓨터공학과" variant="department" />
            <Badge label="예약 중" variant="outline" />
            <Badge label="신고됨" variant="danger" />
            <Badge label="D-3" variant="accent" />
          </View>
        </Section>

        <Section title="Toggle · Radio · Checkbox · Avatar · Spinner">
          <View style={styles.wrapCenter}>
            <Toggle value={toggle} onValueChange={setToggle} />
            <Toggle value={false} disabled />
            <Radio />
            <Radio selected />
            <Checkbox />
            <Checkbox checked />
            <Spinner />
          </View>
          <View style={styles.wrapCenter}>
            <Avatar size={32} />
            <Avatar size={40} />
            <Avatar size={48} />
            <Avatar size={64} />
            <Avatar size={88} />
          </View>
        </Section>

        <Section title="Input · Textarea · Search bar · Code">
          <Input
            label="학교 메일"
            placeholder="학번"
            suffix="@sungshin.ac.kr"
            value={email}
            onChangeText={setEmail}
            helper="학교 메일로 인증 코드를 보내요"
          />
          <Input label="닉네임" value="수정이" error="이미 쓰고 있는 닉네임이에요" />
          <Input label="학과" value="컴퓨터공학과" disabled />
          <Textarea label="설명" placeholder="내용을 적어 주세요" value={memo} onChangeText={setMemo} maxLength={1000} />
          <SearchBar value={query} onChangeText={setQuery} />
          <CodeInput value={code} onChangeText={setCode} />
          <CodeInput value="123456" onChangeText={() => {}} error />
        </Section>

        <Section title="Segmented · Tab">
          <Segmented
            options={[
              { value: "give", label: "내놓아요" },
              { value: "want", label: "구해요" },
            ]}
            value={segment}
            onChange={setSegment}
          />
          <TabRow
            tabs={[
              { value: "sell", label: "거래 중" },
              { value: "done", label: "거래 완료" },
            ]}
            value={tab}
            onChange={setTab}
          />
        </Section>

        <Section title="Section header · List row · Check row · Radio row">
          <SectionHeader title="최근 올라온 물건" onActionPress={() => {}} />
          <View>
            <ListRow label="키워드 알림" value="전공책" count={3} onPress={() => {}} />
            <ListRow variant="toggle" label="채팅 알림" checked={toggle} onCheckedChange={setToggle} />
            <ListRow variant="action" label="수정하기" onPress={() => {}} />
          </View>
          <View>
            <CheckRow label="(필수) 이용약관" checked={agree} onCheckedChange={setAgree} onChevronPress={() => {}} />
            <RadioRow label="거래 금지 물품" selected={radio === "a"} onPress={() => setRadio("a")} />
            <RadioRow label="사기 의심" selected={radio === "b"} onPress={() => setRadio("b")} />
          </View>
        </Section>

        <Section title="Dialog · Bottom sheet · Toast · Empty state">
          <View style={styles.wrap}>
            <Button label="Dialog" size="S" variant="secondary" onPress={() => setDialog("default")} />
            <Button label="Danger Dialog" size="S" variant="secondary" onPress={() => setDialog("danger")} />
            <Button label="Bottom sheet" size="S" variant="secondary" onPress={() => setSheet(true)} />
            <Button label="Toast" size="S" variant="secondary" onPress={() => toast.show("완료했어요", { bottomOffset: 104 })} />
          </View>
          <Toast text="완료했어요" />
          <EmptyState title="비어 있어요" description="아직 올린 물건이 없어요" actionLabel="바로가기" />
        </Section>
      </ScrollView>
      <BottomCta secondary={{ label: "취소" }} primary={{ label: "확인" }} />
      <Dialog
        visible={dialog !== null}
        title={dialog === "danger" ? "글을 삭제할까요?" : "제목"}
        body={dialog === "danger" ? "삭제하면 되돌릴 수 없어요" : "설명"}
        tone={dialog === "danger" ? "danger" : "default"}
        cancelLabel="취소"
        confirmLabel={dialog === "danger" ? "삭제" : "확인"}
        onConfirm={() => setDialog(null)}
        onCancel={() => setDialog(null)}
      />
      <BottomSheet visible={sheet} onClose={() => setSheet(false)} title="시트 제목">
        <View style={styles.sheetBody}>
          <Text style={[typography.body214Regular, { color: c.text.secondary }]}>시트 내용</Text>
          <Button label="확인" fullWidth onPress={() => setSheet(false)} />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  sheetBody: { paddingHorizontal: space.s24, paddingTop: space.s12, gap: space.s16 },
  screen: { flex: 1 },
  content: { paddingHorizontal: space.s24, paddingBottom: space.s40, gap: space.s32 },
  section: { gap: space.s12 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.s8, alignItems: "center" },
  wrapCenter: { flexDirection: "row", flexWrap: "wrap", gap: space.s12, alignItems: "center" },
});
