package com.sujeong.market.chat;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.meta.MetaController;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostRepository;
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

    private final ChatRoomRepository roomRepository;
    private final ChatMessageRepository messageRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;

    public ChatController(ChatRoomRepository roomRepository, ChatMessageRepository messageRepository,
                          PostRepository postRepository, UserRepository userRepository) {
        this.roomRepository = roomRepository;
        this.messageRepository = messageRepository;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
    }

    public record CreateRequest(Long postId) {}
    public record ReadRequest(Long lastMessageId) {}

    // ================= 채팅방 만들기/열기 =================
    @PostMapping
    @Transactional
    public ApiResponse<Map<String, Object>> create(@RequestBody CreateRequest req, HttpServletRequest request) {
        User me = currentUser(request);
        checkCanChat(me);
        if (req == null || req.postId() == null) throw bad("postId가 필요해요.");

        Post post = postRepository.findById(req.postId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));
        if (post.getAuthorId().equals(me.getId())) throw bad("내 글에는 채팅할 수 없어요.");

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
        if (!canTalkTo(author)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "대화할 수 없는 상대예요.");
        }

        ChatRoom room = roomRepository.save(new ChatRoom(post.getId(), post.getAuthorId(), me.getId()));
        post.setChatCount(post.getChatCount() + 1);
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

        // 글·상대 정보를 한 번에 불러옴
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
            item.put("appointment", null);   // TODO: 약속 기능 만들 때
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
            partnerMap.put("nickname", partner.getNickname());
            partnerMap.put("departmentBadge", departmentBadge(partner));
            partnerMap.put("admissionLabel", null);   // TODO: 약속 확정 후 "25학번"
            partnerMap.put("status", partnerStatus(partner));
        }

        // 판매자 = 물건을 내주는 쪽. 내놓아요 글은 글쓴이, 구해요 글은 응답한 상대
        boolean offer = post == null || "OFFER".equals(post.getDirection());
        boolean iAmOwner = room.isOwner(me);
        String myRole = (offer == iAmOwner) ? "SELLER" : "BUYER";

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("post", postMap);
        data.put("partner", partnerMap);
        data.put("myRole", myRole);
        data.put("appointment", null);     // TODO: 약속 기능 만들 때
        data.put("transaction", null);     // TODO: 거래 기능 만들 때
        data.put("transactionId", null);   // TODO: 거래 기능 만들 때
        data.put("applicantCount", post != null && isGiveaway(post) ? roomRepository.countByPostId(post.getId()) : 0);
        data.put("canSend", canTalkTo(partner));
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

        List<Map<String, Object>> items = new ArrayList<>();
        for (int i = desc.size() - 1; i >= 0; i--) {
            items.add(toMessage(desc.get(i)));
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", items);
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

        // 방에 실제로 있는 마지막 메시지보다 앞으로 갈 수는 없음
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
    // WebSocket에서도 같은 모양을 쓰려고 public으로 둠
    public static Map<String, Object> toMessage(ChatMessage m) {
        Map<String, Object> msg = new LinkedHashMap<>();
        msg.put("id", m.getId());
        msg.put("chatRoomId", m.getChatRoomId());
        msg.put("senderId", m.getSenderId());
        msg.put("kind", m.getKind());
        msg.put("content", m.getContent());
        msg.put("appointment", null);   // TODO: 약속 카드 만들 때
        msg.put("sentAt", PostCardMapper.iso(m.getCreatedAt()));
        return msg;
    }

    // 채팅 목록에 보여줄 마지막 메시지 한 줄
    private static String preview(ChatMessage m) {
        return switch (m.getKind()) {
            case "IMAGE" -> "사진";
            case "APPOINTMENT" -> "약속";
            case "EXCHANGE_PROPOSAL" -> "교환 제안";
            default -> m.getContent();
        };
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

    // 상대가 탈퇴·졸업·정지면 대화 불가
    private static boolean canTalkTo(User u) {
        if (u == null) return false;
        String s = u.getVerifyStatus();
        return !"WITHDRAWN".equals(s) && !"GRADUATED".equals(s) && !"SUSPENDED".equals(s);
    }

    private static String departmentBadge(User u) {
        String first = u.getDepartments().split(",")[0];
        String name = MetaController.departmentName(first);
        return name != null ? name : first;
    }

    // 채팅 제한 계정 (글쓰기와 같은 코드)
    private static void checkCanChat(User me) {
        switch (me.getVerifyStatus()) {
            case "SUSPENDED" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "이용이 정지된 계정이에요.");
            case "GRADUATED" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_GRADUATED", "졸업한 계정은 채팅할 수 없어요.");
            case "UNVERIFIED" -> throw new ApiException(HttpStatus.FORBIDDEN, "REVERIFY_REQUIRED", "재인증 후 이용할 수 있어요.");
            default -> { }
        }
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