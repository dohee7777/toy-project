package com.sujeong.market.chat;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.block.BlockRepository;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.meta.MetaController;
import com.sujeong.market.notification.NotificationService;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.review.ReviewRepository;
import com.sujeong.market.trade.Transaction;
import com.sujeong.market.trade.TransactionRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

// 채팅 REST (명세 6번). 메시지 보내기는 WebSocket에서 함.
@RestController
@RequestMapping("/api/chat-rooms")
public class ChatController {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final ChatRoomRepository roomRepository;
    private final ChatMessageRepository messageRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final AppointmentRepository appointmentRepository;
    private final TransactionRepository transactionRepository;
    private final ChatMessageMapper mapper;
    private final ReviewRepository reviewRepository;
    private final NotificationService notificationService;
    private final BlockRepository blockRepository;

    public ChatController(ChatRoomRepository roomRepository, ChatMessageRepository messageRepository,
                          PostRepository postRepository, UserRepository userRepository,
                          AppointmentRepository appointmentRepository,
                          TransactionRepository transactionRepository, ChatMessageMapper mapper,
                          ReviewRepository reviewRepository, NotificationService notificationService,
                          BlockRepository blockRepository) {
        this.roomRepository = roomRepository;
        this.messageRepository = messageRepository;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.appointmentRepository = appointmentRepository;
        this.transactionRepository = transactionRepository;
        this.mapper = mapper;
        this.reviewRepository = reviewRepository;
        this.notificationService = notificationService;
        this.blockRepository = blockRepository;
    }

    public record CreateRequest(Long postId) {}
    public record ReadRequest(Long lastMessageId) {}

    // ================= 채팅방 만들기/열기 =================
    @PostMapping
    @Transactional
    public ApiResponse<Map<String, Object>> create(@RequestBody CreateRequest req, HttpServletRequest request) {
        User me = currentUser(request);
        ChatService.checkCanChat(me);
        if (req == null || req.postId() == null) throw bad("postId가 필요해요.");

        Post post = postRepository.findById(req.postId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));
        if (post.getAuthorId().equals(me.getId())) throw bad("내 글에는 채팅할 수 없어요.");
        if (blockRepository.eitherBlocked(me.getId(), post.getAuthorId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "차단한(또는 나를 차단한) 사용자와는 대화할 수 없어요.");
        }

        // 이미 방이 있으면 같은 방을 돌려줌 (나갔던 방이면 다시 들어옴)
        Optional<ChatRoom> existing = roomRepository.findByPostIdAndPartnerId(post.getId(), me.getId());
        if (existing.isPresent()) {
            ChatRoom room = existing.get();
            room.rejoin(me.getId());
            return ApiResponse.ok(Map.of("chatRoomId", room.getId()));
        }

        if ("CLOSED".equals(post.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "마감된 글이에요.");
        }
        User author = userRepository.findById(post.getAuthorId()).orElse(null);
        if (!ChatService.canTalkTo(author)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "대화할 수 없는 상대예요.");
        }

        ChatRoom room = roomRepository.save(new ChatRoom(post.getId(), post.getAuthorId(), me.getId()));
        post.setChatCount(post.getChatCount() + 1);
        // 나눔 글에 새 채팅방 = 나눔 신청. 작성자에게 알림 (누르면 그 채팅방)
        if (isGiveaway(post)) {
            notificationService.notify(post.getAuthorId(), "STATUS",
                    NotificationService.quote(post.getTitle()) + " 나눔 신청이 왔어요",
                    "신청한 사람 " + roomRepository.countByPostId(post.getId()) + "명", "CHAT_ROOM", room.getId());
        }
        // 온라인 상품(나눔 제외)은 채팅방이 생길 때 거래도 같이 생성 (명세)
        if (post.isOnline() && !isGiveaway(post)) {
            boolean offer = "OFFER".equals(post.getDirection());
            transactionRepository.save(new Transaction(post.getId(), room.getId(),
                    offer ? room.getOwnerId() : room.getPartnerId(),
                    offer ? room.getPartnerId() : room.getOwnerId(),
                    AppointmentService.kindOf(post)));
        }
        return ApiResponse.ok(Map.of("chatRoomId", room.getId()));
    }

    // ================= 채팅 목록 =================
    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> list(@RequestParam(required = false) String cursor,
                                                 @RequestParam(defaultValue = "20") int size,
                                                 HttpServletRequest request) {
        Long me = userId(request);
        if (size < 1) size = 1;
        if (size > 50) size = 50;
        int offset = parseCursor(cursor);

        List<ChatRoom> rooms = roomRepository.findByOwnerIdOrPartnerId(me, me).stream()
                .filter(r -> !r.hasLeft(me))
                .sorted(Comparator.comparing(ChatRoom::sortTime).reversed()
                        .thenComparing(ChatRoom::getId, Comparator.reverseOrder()))
                .toList();

        int total = rooms.size();
        int from = Math.min(offset, total);
        int to = Math.min(offset + size, total);
        List<ChatRoom> page = rooms.subList(from, to);

        Set<Long> postIds = new HashSet<>();
        Set<Long> userIds = new HashSet<>();
        for (ChatRoom r : page) {
            postIds.add(r.getPostId());
            userIds.add(r.partnerOf(me));
        }
        Map<Long, Post> posts = new HashMap<>();
        for (Post p : postRepository.findAllById(postIds)) posts.put(p.getId(), p);
        Map<Long, User> users = new HashMap<>();
        for (User u : userRepository.findAllById(userIds)) users.put(u.getId(), u);

        List<Map<String, Object>> items = new ArrayList<>();
        for (ChatRoom r : page) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", r.getId());

            User partner = users.get(r.partnerOf(me));
            Map<String, Object> partnerMap = null;
            if (partner != null) {
                partnerMap = new LinkedHashMap<>();
                partnerMap.put("id", partner.getId());
                partnerMap.put("nickname", partner.getNickname());
                partnerMap.put("departmentBadge", departmentBadge(partner));
                partnerMap.put("profileImageUrl", partner.getProfileImageUrl());
                partnerMap.put("status", partnerStatus(partner));
            }
            item.put("partner", partnerMap);

            Post p = posts.get(r.getPostId());
            Map<String, Object> postMap = null;
            if (p != null) {
                postMap = new LinkedHashMap<>();
                postMap.put("id", p.getId());
                postMap.put("thumbnailUrl", p.getImageUrls().isEmpty() ? null : p.getImageUrls().get(0));
                postMap.put("title", p.getTitle());
            }
            item.put("post", postMap);

            Optional<ChatMessage> last = messageRepository.findTopByChatRoomIdOrderByIdDesc(r.getId());
            item.put("lastMessage", last.map(ChatController::preview).orElse(null));
            item.put("lastMessageAt", PostCardMapper.iso(r.getLastMessageAt()));
            item.put("unreadCount", messageRepository.countByChatRoomIdAndIdGreaterThanAndSenderIdNot(
                    r.getId(), r.lastReadIdOf(me), me));

            // 확정된 약속 (오늘 이후인 것만)
            Appointment confirmed = appointmentRepository.findByChatRoomIdOrderByIdDesc(r.getId()).stream()
                    .filter(a -> "ACCEPTED".equals(a.getStatus()))
                    .findFirst().orElse(null);
            item.put("appointment", confirmed != null && dDay(confirmed) >= 0 ? summary(confirmed) : null);
            items.add(item);
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", items);
        data.put("nextCursor", to < total ? String.valueOf(to) : null);
        return ApiResponse.ok(data);
    }

    // ================= 채팅방 정보 =================
    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> detail(@PathVariable Long id, HttpServletRequest request) {
        Long me = userId(request);
        ChatRoom room = findMyRoom(id, me);
        Post post = postRepository.findById(room.getPostId()).orElse(null);
        User partner = userRepository.findById(room.partnerOf(me)).orElse(null);

        // 진행 중인 약속(제안됨·확정), 취소되지 않은 거래
        Appointment current = appointmentRepository.findByChatRoomIdOrderByIdDesc(room.getId()).stream()
                .filter(Appointment::isActive).findFirst().orElse(null);
        Transaction tx = transactionRepository.findByChatRoomIdOrderByIdDesc(room.getId()).stream()
                .filter(t -> !"CANCELED".equals(t.getStatus())).findFirst().orElse(null);

        Map<String, Object> postMap = null;
        if (post != null) {
            postMap = new LinkedHashMap<>();
            postMap.put("id", post.getId());
            postMap.put("thumbnailUrl", post.getImageUrls().isEmpty() ? null : post.getImageUrls().get(0));
            postMap.put("title", post.getTitle());
            postMap.put("price", post.getPrice());
            postMap.put("status", post.getStatus());
            postMap.put("isGiveaway", isGiveaway(post));
            postMap.put("isOnline", post.isOnline());
            postMap.put("methods", post.getMethods());
        }

        Map<String, Object> partnerMap = null;
        if (partner != null) {
            partnerMap = new LinkedHashMap<>();
            partnerMap.put("id", partner.getId());
            partnerMap.put("nickname", partner.getNickname());
            partnerMap.put("departmentBadge", departmentBadge(partner));
            // 약속 확정(거래 생성) 후 "25학번", 온라인 상품은 공개 안 함
            boolean reveal = tx != null && post != null && !post.isOnline();
            partnerMap.put("admissionLabel", reveal ? admissionLabel(partner) : null);
            partnerMap.put("status", partnerStatus(partner));
        }

        // 판매자 = 물건을 내주는 쪽. 내놓아요 글은 글쓴이, 구해요 글은 응답한 상대
        boolean offer = post == null || "OFFER".equals(post.getDirection());
        boolean iAmOwner = room.isOwner(me);
        String myRole = (offer == iAmOwner) ? "SELLER" : "BUYER";

        Map<String, Object> txMap = null;
        if (tx != null) {
            txMap = new LinkedHashMap<>();
            txMap.put("id", tx.getId());
            txMap.put("status", tx.getStatus());
            txMap.put("sellerCompleted", tx.isSellerCompleted());
            txMap.put("partnerCompleted", tx.isPartnerCompleted());
            txMap.put("dueDate", tx.getDueDate() == null ? null : tx.getDueDate().toString());
            txMap.put("reviewWritten", reviewRepository.existsByTransactionIdAndAuthorId(tx.getId(), me));
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("id", room.getId());
        data.put("post", postMap);
        data.put("partner", partnerMap);
        data.put("myRole", myRole);
        data.put("appointment", ChatMessageMapper.toAppointment(current));
        data.put("transaction", txMap);
        data.put("transactionId", tx == null ? null : tx.getId());
        data.put("applicantCount", post != null && isGiveaway(post) ? roomRepository.countByPostId(post.getId()) : 0);
        data.put("canSend", ChatService.canTalkTo(partner)
                && (partner == null || !blockRepository.eitherBlocked(me, partner.getId())));
        return ApiResponse.ok(data);
    }

    // ================= 메시지 목록 =================
    @GetMapping("/{id}/messages")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> messages(@PathVariable Long id,
                                                     @RequestParam(required = false) Long before,
                                                     @RequestParam(defaultValue = "30") int size,
                                                     HttpServletRequest request) {
        Long me = userId(request);
        findMyRoom(id, me);
        if (size < 1) size = 1;
        if (size > 100) size = 100;

        // 최신부터 size개를 가져온 뒤, 오래된 → 최신 순으로 뒤집음
        List<ChatMessage> desc = (before == null)
                ? messageRepository.findByChatRoomIdOrderByIdDesc(id, PageRequest.of(0, size))
                : messageRepository.findByChatRoomIdAndIdLessThanOrderByIdDesc(id, before, PageRequest.of(0, size));
        List<ChatMessage> asc = new ArrayList<>(desc);
        java.util.Collections.reverse(asc);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", mapper.toMessages(asc));
        return ApiResponse.ok(data);
    }

    // ================= 읽음 처리 =================
    @PatchMapping("/{id}/read")
    @Transactional
    public ApiResponse<Object> read(@PathVariable Long id, @RequestBody ReadRequest req,
                                    HttpServletRequest request) {
        Long me = userId(request);
        if (req == null || req.lastMessageId() == null) throw bad("lastMessageId가 필요해요.");
        ChatRoom room = findMyRoom(id, me);

        long latest = messageRepository.findTopByChatRoomIdOrderByIdDesc(id).map(ChatMessage::getId).orElse(0L);
        room.markRead(me, Math.min(req.lastMessageId(), latest));
        return ApiResponse.ok(null);
    }

    // ================= 채팅방 나가기 =================
    @DeleteMapping("/{id}")
    @Transactional
    public ApiResponse<Object> leave(@PathVariable Long id, HttpServletRequest request) {
        Long me = userId(request);
        ChatRoom room = findMyRoom(id, me);
        room.leave(me);   // 나만 나감 (상대 화면은 그대로)
        return ApiResponse.ok(null);
    }

    // ================= 도우미 =================
    // 채팅 목록에 보여줄 마지막 메시지 한 줄
    private static String preview(ChatMessage m) {
        return switch (m.getKind()) {
            case "IMAGE" -> "사진";
            case "APPOINTMENT" -> "약속";
            case "EXCHANGE_PROPOSAL" -> "교환 제안";
            case "IDENTITY" -> "신원 공개";
            default -> m.getContent();
        };
    }

    private static long dDay(Appointment a) {
        return ChronoUnit.DAYS.between(LocalDate.now(SEOUL), a.getDate());
    }

    // 채팅 목록용 약속 요약 {date, time, place, dDay}
    private static Map<String, Object> summary(Appointment a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("date", a.getDate().toString());
        m.put("time", a.getTime());
        m.put("place", ChatMessageMapper.place(a.getPlaceId()));
        m.put("dDay", dDay(a));
        return m;
    }

    // 학번 앞 4자리 연도 → "25학번"
    private static String admissionLabel(User u) {
        String sid = u.getStudentId();
        if (sid == null || sid.length() < 4) return null;
        return sid.substring(2, 4) + "학번";
    }

    private static boolean isGiveaway(Post p) {
        return "OFFER".equals(p.getDirection()) && p.getMethods().contains("SELL")
                && p.getPrice() != null && p.getPrice() == 0;
    }

    // 명세: ACTIVE / WITHDRAWN / GRADUATED (정지는 ACTIVE로 두고 canSend=false)
    private static String partnerStatus(User u) {
        if ("WITHDRAWN".equals(u.getVerifyStatus())) return "WITHDRAWN";
        if ("GRADUATED".equals(u.getVerifyStatus())) return "GRADUATED";
        return "ACTIVE";
    }

    private static String departmentBadge(User u) {
        String first = u.getDepartments().split(",")[0];
        String name = MetaController.departmentName(first);
        return name != null ? name : first;
    }

    private ChatRoom findMyRoom(Long id, Long me) {
        ChatRoom room = roomRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "채팅방을 찾을 수 없어요."));
        if (!room.isParticipant(me)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "내 채팅방이 아니에요.");
        }
        return room;
    }

    private static int parseCursor(String cursor) {
        if (cursor == null || cursor.isBlank()) return 0;
        try {
            int offset = Integer.parseInt(cursor);
            if (offset < 0) throw bad("cursor가 올바르지 않아요.");
            return offset;
        } catch (NumberFormatException e) {
            throw bad("cursor가 올바르지 않아요.");
        }
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute(AuthInterceptor.USER_ID);
    }

    private User currentUser(HttpServletRequest request) {
        return userRepository.findById(userId(request))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}