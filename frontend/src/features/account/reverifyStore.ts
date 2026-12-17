// 재인증 코드 화면(reverify/code)에서 인증을 마치면 표시해 두고,
// AU-01 화면이 다시 보일 때 완료 상태 + "재인증을 마쳤어요" 토스트를 보여 준 뒤 이전 화면으로 돌아감
let done = false;

export const reverifyStore = {
  markDone() {
    done = true;
  },
  // 한 번 꺼내면 지움
  takeDone() {
    const value = done;
    done = false;
    return value;
  },
};

// 마감일 "2026-04-30" → "4월 1일 ~ 4월 30일" (마감은 대상 월 말일)
export function reverifyPeriod(dueDate: string) {
  const [, m, d] = dueDate.slice(0, 10).split("-").map(Number);
  return `${m}월 1일 ~ ${m}월 ${d}일`;
}
