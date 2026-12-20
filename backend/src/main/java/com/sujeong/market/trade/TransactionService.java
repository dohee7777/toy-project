package com.sujeong.market.trade;

import com.sujeong.market.chat.ChatMessage;
import com.sujeong.market.chat.ChatMessageMapper;
import com.sujeong.market.chat.ChatMessageRepository;
import com.sujeong.market.chat.ChatRoom;
import com.sujeong.market.chat.ChatRoomRepository;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.notification.NotificationService;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.review.Review;
import com.sujeong.market.review.ReviewRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

// 거래: 완료, 반납 확인, 나눔 받을 사람 선택, 거래 내역, 마이페이지 숫자
@Service
public class TransactionService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final TransactionRepository txRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final ChatRoomRepository roomRepository;
    private final ChatMessageRepository messageRepository;
    private final ChatMessageMapper mapper;
    private final TradePosts tradePosts;
    private final NotificationService notificationService;
    private final ReviewRepository reviewRepository;

    public TransactionService(TransactionRepository txRepository, PostRepository postRepository,
                              UserRepository userRepository, ChatRoomRepository roomRepository,
                              ChatMessageRepository messageRepository, ChatMessageMapper mapper,
                              TradePosts tradePosts, NotificationService notificationService,
                              ReviewRepository reviewRepository) {
        this.txRepository = txRepository;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.roomRepository = roomRepository;
        this.messageRepository = messageRepository;
        this.mapper = mapper;
        this.tradePosts = tradePosts;
        this.notificationService = notificationService;
        this.reviewRepository = reviewRepository;
    }

    public record Outgoing(List<Long> receivers, Map<String, Object> payload) {}
    public record Result(Map<String, Object> data, List<Outgoing> events) {}

    // ================= 거래 완료 (판매자·상대 둘 다 눌러야 완료) =================
    @Transactional
    public Result complete(Long userId, Long txId) {
        Transaction tx = findMine(txId, userId);
        if (!"IN_PROGRESS".equals(tx.getStatus())) throw conflict("완료할 수 있는 거래가 아니에요.");
        User me = user(userId);
        checkCanTrade(me);

        boolean already = tx.getSellerId().equals(userId) ? tx.isSellerCompleted() : tx.isPartnerCompleted();
        if (already) throw conflict("이미 거래 완료를 눌렀어요.");
        tx.markCompletedBy(userId);

        ChatRoom room = tx.getChatRoomId() == null ? null : roomRepository.findById(tx.getChatRoomId()).orElse(null);
        List<Outgoing> events = new ArrayList<>();
        Post post = postRepository.findById(tx.getPostId()).orElse(null);
        Long otherId = tx.getSellerId().equals(userId) ? tx.getPartnerId() : tx.getSellerId();

        if (!tx.bothCompleted()) {
            if (room != null) events.add(system(room, me.getNickname() + "님이 거래 완료를 눌렀어요."));
            // 다른 한 사람에게 (누르면 채팅방)
            notificationService.notify(otherId, "STATUS", me.getNickname() + "님이 거래 완료를 눌렀어요",
                    "거래를 마쳤다면 완료를 눌러 주세요", room != null ? "CHAT_ROOM" : "TRANSACTION",
                    room != null ? room.getId() : tx.getId());
        } else {
            boolean offer = post == null || "OFFER".equals(post.getDirection());
            if ("RENT".equals(tx.getKind())) {
                tx.startRenting(dueDate(post));
                if (post != null) post.setStatus(offer ? "RENTING" : "DONE");
            } else {
                tx.complete();
                if (post != null) post.setStatus(offer ? "SOLD" : "DONE");
            }
            // 교환이면 제안한 사람이 내놓은 글도 판매 완료
            Post offered = tx.getOfferedPostId() == null ? null
                    : postRepository.findById(tx.getOfferedPostId()).orElse(null);
            if (offered != null) offered.setStatus("SOLD");
            // 같은 글의 다른 진행 중 거래는 취소 (교환이면 두 글 모두)
            cancelOthers(tx, post);
            cancelOthers(tx, offered);
            user(tx.getSellerId()).increaseCompletedCount();
            user(tx.getPartnerId()).increaseCompletedCount();
            if (room != null) events.add(system(room, "거래가 완료됐어요."));
            if ("RENTING".equals(tx.getStatus())) {
                // 대여는 반납 확인 때 거래 완료. 지금은 대여 시작만 알림 (양쪽)
                String name = NotificationService.quote(post == null ? "대여" : post.getTitle());
                for (Long id : List.of(tx.getSellerId(), tx.getPartnerId())) {
                    notificationService.notify(id, "STATUS", name + " 대여가 시작됐어요",
                            "반납일 " + NotificationService.day(tx.getDueDate()), "TRANSACTION", tx.getId());
                }
            } else {
                notifyCompleted(tx);
            }
        }
        return new Result(Map.of("transaction", toMap(tx)), events);
    }

    // ================= 반납 확인 (빌려준 사람만, 졸업 계정도 가능) =================
    @Transactional
    public Result returned(Long userId, Long txId) {
        Transaction tx = findMine(txId, userId);
        if (!tx.getSellerId().equals(userId)) throw forbidden("빌려준 사람만 반납을 확인할 수 있어요.");
        if (!"RENTING".equals(tx.getStatus())) throw conflict("대여 중인 거래가 아니에요.");
        tx.markReturned();

        Post post = postRepository.findById(tx.getPostId()).orElse(null);
        if (post != null && "OFFER".equals(post.getDirection())) {
            post.setRentCount(post.getRentCount() + 1);
            if ("RENTING".equals(post.getStatus())) post.setStatus("AVAILABLE");   // 마감(CLOSED) 글은 그대로
        }

        List<Outgoing> events = new ArrayList<>();
        ChatRoom room = tx.getChatRoomId() == null ? null : roomRepository.findById(tx.getChatRoomId()).orElse(null);
        if (room != null) events.add(system(room, "반납이 확인됐어요."));
        notifyCompleted(tx);   // 대여는 반납 완료가 거래 완료
        return new Result(Map.of("transaction", toMap(tx)), events);
    }

    // ================= 나눔 받을 사람 선택 (나눔 글 작성자만) =================
    @Transactional
    public Result selectRecipient(Long userId, Long roomId) {
        ChatRoom room = roomRepository.findById(roomId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "채팅방을 찾을 수 없어요."));
        if (!room.isParticipant(userId)) throw forbidden("내 채팅방이 아니에요.");
        if (!room.isOwner(userId)) throw forbidden("나눔 글 작성자만 받을 사람을 고를 수 있어요.");

        Post post = postRepository.findById(room.getPostId()).orElseThrow(() -> conflict("삭제된 글이에요."));
        if (!isGiveaway(post)) throw conflict("나눔 글이 아니에요.");
        if (!"ON_SALE".equals(post.getStatus())) throw conflict("이미 받을 사람을 골랐거나 거래할 수 없는 글이에요.");
        checkCanTrade(user(userId));
        User partner = userRepository.findById(room.getPartnerId()).orElse(null);
        if (!canTalkTo(partner)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "대화할 수 없는 상대예요.");
        }

        Transaction tx = txRepository.save(new Transaction(post.getId(), room.getId(),
                room.getOwnerId(), room.getPartnerId(), "GIVE"));
        post.setStatus("RESERVED");

        List<Outgoing> events = new ArrayList<>();
        events.add(system(room, "나눔 받을 사람으로 선택됐어요."));
        notificationService.notify(room.getPartnerId(), "STATUS",
                NotificationService.quote(post.getTitle()) + " 나눔 받을 사람으로 정해졌어요",
                "약속을 잡아 보세요", "CHAT_ROOM", room.getId());
        return new Result(Map.of("transactionId", tx.getId()), events);
    }

    // ================= 거래 내역 =================
    @Transactional(readOnly = true)
    public Map<String, Object> list(Long userId, String type, String status, String q, String cursor, int size) {
        if (type != null && !List.of("BUY", "SELL", "RENT", "EXCHANGE").contains(type)) throw bad("type이 올바르지 않아요.");
        if (status != null && !List.of("IN_PROGRESS", "COMPLETED").contains(status)) throw bad("status가 올바르지 않아요.");
        if (size < 1) size = 1;
        if (size > 50) size = 50;
        int offset = parseCursor(cursor);

        List<Transaction> mine = txRepository.findBySellerIdOrPartnerIdOrderByIdDesc(userId, userId);
        Map<Long, Post> posts = loadPosts(mine);
        String keyword = q == null ? "" : q.trim().toLowerCase();
        // 앱의 "진행 중" 칩 = IN_PROGRESS + RENTING, "거래 완료" 칩 = COMPLETED + RETURNED
        List<String> statuses = status == null ? null
                : "IN_PROGRESS".equals(status) ? List.of("IN_PROGRESS", "RENTING") : List.of("COMPLETED", "RETURNED");

        List<Transaction> filtered = mine.stream()
                .filter(t -> visible(t, posts.get(t.getPostId())))
                .filter(t -> statuses == null || statuses.contains(t.getStatus()))
                .filter(t -> type == null || matchesType(t, userId, type))
                .filter(t -> keyword.isEmpty() || (posts.get(t.getPostId()) != null
                        && posts.get(t.getPostId()).getTitle().toLowerCase().contains(keyword)))
                .toList();

        int total = filtered.size();
        int from = Math.min(offset, total);
        int to = Math.min(offset + size, total);
        List<Transaction> page = filtered.subList(from, to);

        Set<Long> partnerIds = new HashSet<>();
        for (Transaction t : page) partnerIds.add(t.getSellerId().equals(userId) ? t.getPartnerId() : t.getSellerId());
        Map<Long, User> users = new HashMap<>();
        for (User u : userRepository.findAllById(partnerIds)) users.put(u.getId(), u);

        // 내가 후기를 쓴 거래
        Set<Long> reviewed = new HashSet<>();
        List<Long> pageIds = page.stream().map(Transaction::getId).toList();
        if (!pageIds.isEmpty()) {
            for (Review r : reviewRepository.findByAuthorIdAndTransactionIdIn(userId, pageIds)) {
                reviewed.add(r.getTransactionId());
            }
        }

        List<Map<String, Object>> items = new ArrayList<>();
        for (Transaction t : page) {
            boolean seller = t.getSellerId().equals(userId);
            Post p = posts.get(t.getPostId());

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", t.getId());

            Map<String, Object> postMap = null;
            if (p != null) {
                postMap = new LinkedHashMap<>();
                postMap.put("id", p.getId());
                postMap.put("title", p.getTitle());
                postMap.put("thumbnailUrl", p.getImageUrls().isEmpty() ? null : p.getImageUrls().get(0));
                postMap.put("price", p.getPrice());
            }
            item.put("post", postMap);

            User other = users.get(seller ? t.getPartnerId() : t.getSellerId());
            Map<String, Object> partner = null;
            if (other != null) {
                partner = new LinkedHashMap<>();
                partner.put("id", other.getId());
                partner.put("nickname", other.getNickname());
            }
            item.put("partner", partner);

            item.put("type", viewerType(t, userId));
            item.put("status", t.getStatus());
            item.put("myRole", seller ? "SELLER" : "BUYER");
            item.put("createdAt", PostCardMapper.iso(t.getCreatedAt()));
            item.put("completedAt", PostCardMapper.iso(t.getCompletedAt()));
            item.put("dueDate", t.getDueDate() == null ? null : t.getDueDate().toString());
            item.put("returnedAt", PostCardMapper.iso(t.getReturnedAt()));
            item.put("dDay", "RENTING".equals(t.getStatus()) && t.getDueDate() != null
                    ? ChronoUnit.DAYS.between(LocalDate.now(SEOUL), t.getDueDate()) : null);
            item.put("reviewWritten", reviewed.contains(t.getId()));
            items.add(item);
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", items);
        data.put("nextCursor", to < total ? String.valueOf(to) : null);
        return data;
    }

    // ================= 마이페이지 숫자 =================
    @Transactional(readOnly = true)
    public Map<String, Long> counts(Long userId) {
        List<Transaction> mine = txRepository.findBySellerIdOrPartnerIdOrderByIdDesc(userId, userId);
        Map<Long, Post> posts = loadPosts(mine);
        long sold = 0, rentManage = 0, purchases = 0;
        for (Transaction t : mine) {
            if (!visible(t, posts.get(t.getPostId()))) continue;
            boolean seller = t.getSellerId().equals(userId);
            String s = t.getStatus();
            if (seller && !"RENT".equals(t.getKind()) && "COMPLETED".equals(s)) sold++;
            if (seller && "RENT".equals(t.getKind()) && ("IN_PROGRESS".equals(s) || "RENTING".equals(s))) rentManage++;
            if (!seller && ("COMPLETED".equals(s) || "RENTING".equals(s) || "RETURNED".equals(s))) purchases++;
        }
        Map<String, Long> out = new LinkedHashMap<>();
        out.put("sold", sold);
        out.put("rentManage", rentManage);
        out.put("purchases", purchases);
        return out;
    }

    // 탈퇴 경고용: 진행 중(IN_PROGRESS·RENTING) 거래 수
    @Transactional(readOnly = true)
    public long activeCount(Long userId) {
        List<Transaction> mine = txRepository.findBySellerIdOrPartnerIdOrderByIdDesc(userId, userId);
        Map<Long, Post> posts = loadPosts(mine);
        return mine.stream()
                .filter(t -> visible(t, posts.get(t.getPostId())))
                .filter(t -> "IN_PROGRESS".equals(t.getStatus()) || "RENTING".equals(t.getStatus()))
                .count();
    }

    // ================= 도우미 =================
    // 거래 완료 알림 (양쪽): "거래가 완료됐어요 / ○○님에게 후기를 남겨 주세요". 누르면 후기 쓰기
    private void notifyCompleted(Transaction tx) {
        User seller = userRepository.findById(tx.getSellerId()).orElse(null);
        User partner = userRepository.findById(tx.getPartnerId()).orElse(null);
        notificationService.notify(tx.getSellerId(), "STATUS", "거래가 완료됐어요",
                (partner == null ? "상대" : partner.getNickname()) + "님에게 후기를 남겨 주세요", "TRANSACTION", tx.getId());
        notificationService.notify(tx.getPartnerId(), "STATUS", "거래가 완료됐어요",
                (seller == null ? "상대" : seller.getNickname()) + "님에게 후기를 남겨 주세요", "TRANSACTION", tx.getId());
    }

    // 이 글로 진행 중인 다른 거래를 취소하고, 그 거래에 묶여 있던 글은 원래 상태로
    private void cancelOthers(Transaction done, Post post) {
        if (post == null) return;
        List<Transaction> others = new ArrayList<>(txRepository.findByPostIdAndStatus(post.getId(), "IN_PROGRESS"));
        others.addAll(txRepository.findByOfferedPostIdAndStatus(post.getId(), "IN_PROGRESS"));
        for (Transaction other : others) {
            if (other.getId().equals(done.getId()) || !"IN_PROGRESS".equals(other.getStatus())) continue;
            other.cancel();
            tradePosts.release(other);
        }
    }

    // 취소된 거래, 아무도 완료를 안 누른 온라인 상품 거래는 내역·숫자·탈퇴 경고에서 뺌
    private static boolean visible(Transaction t, Post post) {
        if ("CANCELED".equals(t.getStatus())) return false;
        boolean untouchedOnline = post != null && post.isOnline() && "IN_PROGRESS".equals(t.getStatus())
                && !t.isSellerCompleted() && !t.isPartnerCompleted();
        return !untouchedOnline;
    }

    // 보는 사람 기준 종류: 판매 거래는 판매자에게 SELL, 상대에게 BUY
    private static String viewerType(Transaction t, Long userId) {
        if ("SELL".equals(t.getKind())) return t.getSellerId().equals(userId) ? "SELL" : "BUY";
        return t.getKind();
    }

    private static boolean matchesType(Transaction t, Long userId, String type) {
        String vt = viewerType(t, userId);
        if (type.equals(vt)) return true;
        boolean seller = t.getSellerId().equals(userId);
        if ("GIVE".equals(vt)) return seller ? "SELL".equals(type) : "BUY".equals(type);
        return false;
    }

    private static LocalDate dueDate(Post post) {
        LocalDate today = LocalDate.now(SEOUL);
        if (post == null || "HOUR".equals(post.getRentDurationUnit())) return today;
        Integer days = post.getRentMaxDuration() != null ? post.getRentMaxDuration() : post.getRentMinDuration();
        return today.plusDays(days != null ? days : 1);
    }

    private Map<Long, Post> loadPosts(List<Transaction> list) {
        Set<Long> ids = new HashSet<>();
        for (Transaction t : list) ids.add(t.getPostId());
        Map<Long, Post> posts = new HashMap<>();
        for (Post p : postRepository.findAllById(ids)) posts.put(p.getId(), p);
        return posts;
    }

    private Outgoing system(ChatRoom room, String text) {
        ChatMessage m = messageRepository.save(new ChatMessage(room.getId(), null, "SYSTEM", text));
        room.touchLastMessage(m.getCreatedAt());
        List<Long> receivers = new ArrayList<>();
        for (Long id : List.of(room.getOwnerId(), room.getPartnerId())) {
            if (!room.hasLeft(id)) receivers.add(id);
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "MESSAGE");
        payload.put("message", mapper.toMessage(m));
        return new Outgoing(receivers, payload);
    }

    static Map<String, Object> toMap(Transaction tx) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", tx.getId());
        m.put("status", tx.getStatus());
        m.put("sellerCompleted", tx.isSellerCompleted());
        m.put("partnerCompleted", tx.isPartnerCompleted());
        m.put("dueDate", tx.getDueDate() == null ? null : tx.getDueDate().toString());
        return m;
    }

    private Transaction findMine(Long txId, Long userId) {
        Transaction tx = txRepository.findById(txId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "거래를 찾을 수 없어요."));
        if (!tx.isParticipant(userId)) throw forbidden("내 거래가 아니에요.");
        return tx;
    }

    private User user(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
    }

    private static boolean isGiveaway(Post p) {
        return "OFFER".equals(p.getDirection()) && p.getMethods().contains("SELL")
                && p.getPrice() != null && p.getPrice() == 0;
    }

    private static boolean canTalkTo(User u) {
        if (u == null) return false;
        String s = u.getVerifyStatus();
        return !"WITHDRAWN".equals(s) && !"GRADUATED".equals(s) && !"SUSPENDED".equals(s);
    }

    private static void checkCanTrade(User me) {
        switch (me.getVerifyStatus()) {
            case "SUSPENDED" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "이용이 정지된 계정이에요.");
            case "GRADUATED" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_GRADUATED", "졸업한 계정은 거래할 수 없어요.");
            case "UNVERIFIED" -> throw new ApiException(HttpStatus.FORBIDDEN, "REVERIFY_REQUIRED", "재인증 후 이용할 수 있어요.");
            default -> { }
        }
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

    private static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", message);
    }

    private static ApiException forbidden(String message) {
        return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", message);
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}