package com.sujeong.market.chat;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.freetime.FreeTime;
import com.sujeong.market.freetime.FreeTimeRepository;
import com.sujeong.market.meta.MetaController;
import com.sujeong.market.notification.NotificationService;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.trade.TradePosts;
import com.sujeong.market.trade.Transaction;
import com.sujeong.market.trade.TransactionRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 약속: 겹치는 공강 추천, 제안, 수락·변경 요청·취소
@Service
public class AppointmentService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final List<String> DAYS = List.of("MON", "TUE", "WED", "THU", "FRI", "SAT");
    private static final String TIME_PATTERN = "^([01]\\d|2[0-3]):[0-5]\\d$";
    private static final List<String> OPEN_STATUSES = List.of("ON_SALE", "AVAILABLE", "OPEN");

    private final ChatRoomRepository roomRepository;
    private final ChatMessageRepository messageRepository;
    private final AppointmentRepository appointmentRepository;
    private final TransactionRepository transactionRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final FreeTimeRepository freeTimeRepository;
    private final ChatMessageMapper mapper;
    private final ExchangeProposalRepository proposalRepository;
    private final TradePosts tradePosts;
    private final NotificationService notificationService;

    public AppointmentService(ChatRoomRepository roomRepository, ChatMessageRepository messageRepository,
                              AppointmentRepository appointmentRepository,
                              TransactionRepository transactionRepository, PostRepository postRepository,
                              UserRepository userRepository, FreeTimeRepository freeTimeRepository,
                              ChatMessageMapper mapper, ExchangeProposalRepository proposalRepository,
                              TradePosts tradePosts, NotificationService notificationService) {
        this.roomRepository = roomRepository;
        this.messageRepository = messageRepository;
        this.appointmentRepository = appointmentRepository;
        this.transactionRepository = transactionRepository;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.freeTimeRepository = freeTimeRepository;
        this.mapper = mapper;
        this.proposalRepository = proposalRepository;
        this.tradePosts = tradePosts;
        this.notificationService = notificationService;
    }

    // 실시간으로 보낼 것: 받을 사람 + 내용
    public record Outgoing(List<Long> receivers, Map<String, Object> payload) {}
    public record Result(Map<String, Object> data, List<Outgoing> events) {}

    // ================= 겹치는 공강·거래 장소 =================
    @Transactional(readOnly = true)
    public Map<String, Object> suggestions(Long userId, Long roomId) {
        ChatRoom room = findMyRoom(roomId, userId);
        Post post = postRepository.findById(room.getPostId()).orElse(null);

        List<FreeTime> mine = slots(userId);
        List<FreeTime> theirs = slots(room.partnerOf(userId));

        List<Map<String, Object>> free = new ArrayList<>();
        for (String day : DAYS) {
            List<int[]> a = intervals(mine, day);
            List<int[]> b = intervals(theirs, day);
            int i = 0, j = 0;
            while (i < a.size() && j < b.size()) {
                int s = Math.max(a.get(i)[0], b.get(j)[0]);
                int e = Math.min(a.get(i)[1], b.get(j)[1]);
                if (s < e) free.add(slot(day, s, e));
                if (a.get(i)[1] < b.get(j)[1]) i++; else j++;
            }
        }

        List<Map<String, Object>> places = new ArrayList<>();
        for (MetaController.Place p : MetaController.placesOf(post == null ? null : post.getCampus())) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", p.id());
            m.put("name", p.name());
            m.put("campus", p.campus());
            places.add(m);
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("freeSlots", free);
        data.put("myFreeTimeRegistered", freeTimeRepository.existsByUserId(userId));
        data.put("places", places);
        return data;
    }

    // ================= 약속 제안 =================
    @Transactional
    public Result propose(Long userId, Long roomId, String date, String time, Integer placeId) {
        ChatRoom room = findMyRoom(roomId, userId);
        ChatService.checkCanChat(user(userId));
        checkPartner(room, userId);
        tradablePost(room);
        LocalDate d = parseDate(date);
        checkTime(time);
        checkPlace(placeId);

        boolean busy = appointmentRepository.findByChatRoomIdOrderByIdDesc(roomId).stream()
                .anyMatch(Appointment::isActive);
        if (busy) throw conflict("이미 진행 중인 약속이 있어요. 변경 요청을 해 주세요.");

        Appointment a = appointmentRepository.save(new Appointment(roomId, userId, d, time, placeId));
        List<Outgoing> events = new ArrayList<>();
        events.add(saveMessage(room, userId, "APPOINTMENT", null, a.getId()));
        notifyAppointment(room.partnerOf(userId), room, nickname(userId) + "님이 약속을 제안했어요", a);
        return new Result(Map.of("appointment", ChatMessageMapper.toAppointment(a)), events);
    }

    // ================= 수락·변경 요청·취소 =================
    @Transactional
    public Result act(Long userId, Long appointmentId, String action, String date, String time, Integer placeId) {
        Appointment a = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "약속을 찾을 수 없어요."));
        ChatRoom room = findMyRoom(a.getChatRoomId(), userId);
        if (action == null) throw bad("action이 필요해요.");

        List<Outgoing> events = new ArrayList<>();
        Appointment result;

        switch (action) {
            case "ACCEPT" -> {
                if (!"PROPOSED".equals(a.getStatus())) throw conflict("수락할 수 있는 약속이 아니에요.");
                if (a.getProposedBy().equals(userId)) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "상대가 제안한 약속만 수락할 수 있어요.");
                }
                ChatService.checkCanChat(user(userId));
                checkPartner(room, userId);
                Post post = tradablePost(room);

                boolean firstConfirm = activeTx(room) == null;
                if (firstConfirm) {
                    Transaction tx = newTx(room, post);
                    // 교환 제안이 수락된 방이면 교환 거래. 제안한 사람이 내놓은 글도 같이 예약 중
                    ExchangeProposal ex = proposalRepository.findByChatRoomIdOrderByIdDesc(room.getId()).stream()
                            .filter(x -> "ACCEPTED".equals(x.getStatus())).findFirst().orElse(null);
                    if (ex != null) {
                        if (ex.getOfferedPostId() != null) {
                            Post offered = postRepository.findById(ex.getOfferedPostId()).orElse(null);
                            if (offered == null || !"ON_SALE".equals(offered.getStatus())) {
                                throw conflict("교환하기로 한 물건이 이미 거래 중이거나 삭제됐어요.");
                            }
                            offered.setStatus("RESERVED");
                        }
                        tx.toExchange(ex.getOfferedPostId());
                    }
                    transactionRepository.save(tx);
                }
                a.accept();
                if (OPEN_STATUSES.contains(post.getStatus())) post.setStatus("RESERVED");

                events.add(update(room, a, userId));
                events.add(saveMessage(room, null, "SYSTEM", "약속이 확정됐어요.", null));
                // ⭐ 신원 공개 카드: 처음 확정될 때 한 번, 두 사람 학번(입학 연도)·학과 공개. 온라인 거래는 제외
                if (firstConfirm && !post.isOnline() && !messageRepository.existsByChatRoomIdAndKind(room.getId(), "IDENTITY")) {
                    events.add(saveMessage(room, null, "IDENTITY", null, null));
                }
                notifyAppointment(a.getProposedBy(), room, "약속이 확정됐어요", a);
                result = a;
            }
            case "CHANGE_REQUESTED" -> {
                if (!a.isActive()) throw conflict("변경할 수 있는 약속이 아니에요.");
                ChatService.checkCanChat(user(userId));
                checkPartner(room, userId);
                LocalDate d = parseDate(date);
                checkTime(time);
                checkPlace(placeId);

                a.markChangeRequested();
                Appointment next = appointmentRepository.save(new Appointment(room.getId(), userId, d, time, placeId));

                events.add(update(room, a, userId));
                events.add(saveMessage(room, userId, "APPOINTMENT", null, next.getId()));
                notifyAppointment(room.partnerOf(userId), room, nickname(userId) + "님이 약속을 제안했어요", next);
                result = next;
            }
            case "CANCEL" -> {
                if (!a.isActive()) throw conflict("취소할 수 있는 약속이 아니에요.");
                a.cancel(userId);

                // 확정된 거래가 있었으면: 거래 취소, 글 상태 복귀(교환이면 두 글 모두), 취소한 사람 cancelCount +1
                Transaction tx = activeTx(room);
                if (tx != null) {
                    tx.cancel();
                    tradePosts.release(tx);
                    user(userId).increaseCancelCount();
                }

                events.add(update(room, a, userId));
                events.add(saveMessage(room, null, "SYSTEM", "약속이 취소됐어요.", null));
                notifyAppointment(room.partnerOf(userId), room, nickname(userId) + "님이 약속을 취소했어요", a);
                result = a;
            }
            // ⭐ 합의 취소: 확정된 약속에 취소 요청 → 상대가 수락하면 둘 다 취소 횟수 없이 취소
            case "CANCEL_REQUEST" -> {
                if (!"ACCEPTED".equals(a.getStatus())) throw conflict("확정된 약속만 취소를 요청할 수 있어요.");
                if (a.getCancelRequestedBy() != null) throw conflict("이미 취소 요청 중인 약속이에요.");
                a.requestCancel(userId);
                events.add(update(room, a, userId));
                events.add(saveMessage(room, null, "SYSTEM", nickname(userId) + "님이 약속 취소를 요청했어요.", null));
                notificationService.notify(room.partnerOf(userId), "APPOINTMENT",
                        nickname(userId) + "님이 약속 취소를 요청했어요", "수락하면 서로 취소 횟수에 남지 않아요",
                        "CHAT_ROOM", room.getId());
                result = a;
            }
            case "CANCEL_ACCEPT" -> {
                Long requester = a.getCancelRequestedBy();
                if (!"ACCEPTED".equals(a.getStatus()) || requester == null) throw conflict("취소 요청이 없는 약속이에요.");
                if (requester.equals(userId)) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "상대가 요청한 취소만 수락할 수 있어요.");
                }
                a.cancel(requester);
                Transaction tx = activeTx(room);
                if (tx != null) {
                    tx.cancel();
                    tradePosts.release(tx);   // 취소 횟수는 안 올림
                }
                events.add(update(room, a, userId));
                events.add(saveMessage(room, null, "SYSTEM", "약속이 합의로 취소됐어요.", null));
                notificationService.notify(requester, "APPOINTMENT", nickname(userId) + "님이 약속 취소에 동의했어요",
                        "취소 횟수에 남지 않아요", "CHAT_ROOM", room.getId());
                result = a;
            }
            case "CANCEL_REJECT" -> {
                Long requester = a.getCancelRequestedBy();
                if (!"ACCEPTED".equals(a.getStatus()) || requester == null) throw conflict("취소 요청이 없는 약속이에요.");
                if (requester.equals(userId)) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "상대가 요청한 취소만 거절할 수 있어요.");
                }
                a.clearCancelRequest();
                events.add(update(room, a, userId));
                events.add(saveMessage(room, null, "SYSTEM", "약속 취소 요청이 거절됐어요. 약속은 그대로예요.", null));
                notificationService.notify(requester, "APPOINTMENT", nickname(userId) + "님이 약속 취소 요청을 거절했어요",
                        "약속은 그대로예요", "CHAT_ROOM", room.getId());
                result = a;
            }
            default -> throw bad("action은 ACCEPT, CHANGE_REQUESTED, CANCEL, CANCEL_REQUEST, CANCEL_ACCEPT, CANCEL_REJECT 중 하나예요.");
        }

        return new Result(Map.of("appointment", ChatMessageMapper.toAppointment(result)), events);
    }

    // ================= 도우미 =================
    // 약속 알림 (본문: 12월 21일 14:30 · 장소). 누르면 채팅방
    private void notifyAppointment(Long receiverId, ChatRoom room, String title, Appointment a) {
        String place = MetaController.placeName(a.getPlaceId());
        String content = NotificationService.day(a.getDate()) + " " + a.getTime() + (place == null ? "" : " · " + place);
        notificationService.notify(receiverId, "APPOINTMENT", title, content, "CHAT_ROOM", room.getId());
    }

    private String nickname(Long userId) {
        return userRepository.findById(userId).map(User::getNickname).orElse("상대");
    }

    private Outgoing saveMessage(ChatRoom room, Long senderId, String kind, String content, Long appointmentId) {
        ChatMessage m = messageRepository.save(new ChatMessage(room.getId(), senderId, kind, content, appointmentId));
        room.touchLastMessage(m.getCreatedAt());
        if (senderId != null) {
            room.rejoin(senderId);
            room.markRead(senderId, m.getId());
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "MESSAGE");
        payload.put("message", mapper.toMessage(m));
        return new Outgoing(receivers(room, senderId), payload);
    }

    private Outgoing update(ChatRoom room, Appointment a, Long actorId) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "APPOINTMENT_UPDATE");
        payload.put("chatRoomId", room.getId());
        payload.put("appointment", ChatMessageMapper.toAppointment(a));
        return new Outgoing(receivers(room, actorId), payload);
    }

    // 행동한 사람 + 방을 나가지 않은 참여자
    private static List<Long> receivers(ChatRoom room, Long actorId) {
        List<Long> out = new ArrayList<>();
        for (Long id : List.of(room.getOwnerId(), room.getPartnerId())) {
            if (id.equals(actorId) || !room.hasLeft(id)) out.add(id);
        }
        return out;
    }

    private Transaction activeTx(ChatRoom room) {
        return transactionRepository.findByChatRoomIdOrderByIdDesc(room.getId()).stream()
                .filter(t -> "IN_PROGRESS".equals(t.getStatus())).findFirst().orElse(null);
    }

    // 판매자 = 물건을 내주는 쪽 (내놓아요: 글쓴이, 구해요: 응답한 상대)
    private static Transaction newTx(ChatRoom room, Post post) {
        boolean offer = "OFFER".equals(post.getDirection());
        Long sellerId = offer ? room.getOwnerId() : room.getPartnerId();
        Long partnerId = offer ? room.getPartnerId() : room.getOwnerId();
        return new Transaction(post.getId(), room.getId(), sellerId, partnerId, kindOf(post));
    }

    // 거래 종류(판매자 기준): SELL / RENT / EXCHANGE / GIVE
    static String kindOf(Post post) {
        List<String> m = post.getMethods();
        if ("OFFER".equals(post.getDirection())) {
            boolean giveaway = m.contains("SELL") && post.getPrice() != null && post.getPrice() == 0;
            if (giveaway) return "GIVE";
            if (m.contains("SELL")) return "SELL";
            if (m.contains("RENT")) return "RENT";
            return "EXCHANGE";
        }
        return m.contains("BUY") ? "SELL" : "RENT";
    }

    private Post tradablePost(ChatRoom room) {
        Post post = postRepository.findById(room.getPostId())
                .orElseThrow(() -> conflict("삭제된 글이에요."));
        if (!OPEN_STATUSES.contains(post.getStatus()) && !"RESERVED".equals(post.getStatus())) {
            throw conflict("거래할 수 없는 상태의 글이에요.");
        }
        return post;
    }

    private void checkPartner(ChatRoom room, Long userId) {
        User partner = userRepository.findById(room.partnerOf(userId)).orElse(null);
        if (!ChatService.canTalkTo(partner)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "대화할 수 없는 상대예요.");
        }
    }

    private ChatRoom findMyRoom(Long id, Long userId) {
        ChatRoom room = roomRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "채팅방을 찾을 수 없어요."));
        if (!room.isParticipant(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "내 채팅방이 아니에요.");
        }
        return room;
    }

    private User user(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
    }

    private List<FreeTime> slots(Long userId) {
        return freeTimeRepository.findByUserIdOrderByIdAsc(userId).stream()
                .filter(f -> "SLOT".equals(f.getKind())).toList();
    }

    private static List<int[]> intervals(List<FreeTime> list, String day) {
        List<int[]> out = new ArrayList<>();
        for (FreeTime f : list) {
            if (day.equals(f.getDayOfWeek())) out.add(new int[]{toMin(f.getStartTime()), toMin(f.getEndTime())});
        }
        out.sort(Comparator.comparingInt(x -> x[0]));
        return out;
    }

    private static Map<String, Object> slot(String day, int start, int end) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("day", day);
        m.put("start", String.format("%02d:%02d", start / 60, start % 60));
        m.put("end", String.format("%02d:%02d", end / 60, end % 60));
        return m;
    }

    private static int toMin(String t) {
        return Integer.parseInt(t.substring(0, 2)) * 60 + Integer.parseInt(t.substring(3, 5));
    }

    private static LocalDate parseDate(String date) {
        if (date == null) throw bad("date가 필요해요.");
        LocalDate d;
        try {
            d = LocalDate.parse(date);
        } catch (DateTimeParseException e) {
            throw bad("date는 2026-12-20 형식이에요.");
        }
        if (d.isBefore(LocalDate.now(SEOUL))) throw bad("지난 날짜로는 약속을 잡을 수 없어요.");
        return d;
    }

    private static void checkTime(String time) {
        if (time == null || !time.matches(TIME_PATTERN)) throw bad("time은 14:30 형식이에요.");
    }

    private static void checkPlace(Integer placeId) {
        if (placeId == null || MetaController.placeName(placeId) == null) throw bad("거래 장소가 올바르지 않아요.");
    }

    private static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", message);
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}