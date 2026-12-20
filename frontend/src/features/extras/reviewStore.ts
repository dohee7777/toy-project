// 이번 실행에서 후기를 쓴 거래 id (채팅방·거래 내역의 [후기 쓰기] 버튼을 바로 숨기려고)
// 서버의 reviewWritten 값이 오면 그 값이 우선
const written = new Set<number>();

export const reviewStore = {
  markWritten(transactionId: number) {
    written.add(transactionId);
  },
  isWritten(transactionId: number | null | undefined) {
    return transactionId != null && written.has(transactionId);
  },
};
