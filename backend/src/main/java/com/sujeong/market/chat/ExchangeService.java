package com.sujeong.market.chat;

import com.sujeong.market.block.BlockRepository;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.notification.NotificationService;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.trade.Transaction;
import com.sujeong.market.trade.TransactionRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

// 교환 제안: 내 글 후보, 제안 보내기, 수락·거절 (명세 5번)
@Service
public class ExchangeService {

    private static final int MAX_OTHER_ITEM = 100;
    private static final int MAX_MESSAGE = 1000;

    private final ExchangeProposalRepository proposalRepository;
    private final ChatRoomRepository roomRepository;
    private final ChatMessageRepository messageRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final PostCardMapper cardMapper;
    private final ChatMessageMapper mapper;
    private final NotificationService notificationService;
    private final BlockRepository blockRepository;

    public ExchangeService(ExchangeProposalRepository proposalRepository, ChatRoomRepository roomRepository,
                           ChatMessageRepository messageRepository, PostRepository postRepository,
                           UserRepository userRepository, TransactionRepository transactionRepository,
                           PostCardMapper cardMapper, ChatMessageMapper mapper,
                           NotificationService notificationService, BlockRepository blockRepository) {
        this.proposalRepository = proposalRepository;
        this.roomRepository = roomRepository;
        this.messageRepository = messageRepository;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.transactionRepository = transactionRepository;
        this.cardMapper = cardMapper;
        this.mapper = mapper;
        this.notificationService = notificationService;
        this.blockRepository = blockRepository;
    }

    public record Outgoing(List<Long> receivers, Map<String, Object> payload) {}
    public record Result(Map<String, Object> data, List<Outgoing> events) {}

    // ================= 내 글 후보 (판매 중인 내 내놓아요 글) =================
    @Transactional(readOnly = true)
    public Map<String, Object> candidates(Long userId, Long postId) {
        Post target = exchangePost(postId, userId);

        Set<String> wanted = new HashSet<>();
        for (String t : target.getWantedTags()) wanted.add(norm(t));

        List<Post> mine = postRepository.findAll().stream()
                .filter(p -> userId.equals(p.getAuthorId()))
                .filter(p -> "OFFER".equals(p.getDirection()))
                .filter(p -> "ON_SALE".equals(p.getStatus()))
                .filter(p -> !p.getId().equals(target.getId()))
                .sorted(Comparator.comparing(Post::getId).reversed())
                .toList();

        List<Map<String, Object>> items = new ArrayList<>(cardMapper.toCards(mine, userId));
        for (int i = 0; i < mine.size(); i++) {
            List<String> matched = mine.get(i).getTags().stream()
                    .filter(t -> wanted.contains(norm(t)))
                    .toList();
            items.get(i).put("recommended", !matched.isEmpty());
            items.get(i).put("matchedTags", matched);
        }
        // 추천 글을 위로 (그 안에서는 최신순 유지)
        items.sort(Comparator.comparing((Map<String, Object> m) -> !(Boolean) m.get("recommended")));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", items);
        return data;
    }

    // ================= 교환 제안 보내기 =================
    @Transactional
    public Result propose(Long userId, Long postId, Long offeredPostId, String otherItem, String message) {
        User me = user(userId);
        ChatService.checkCanChat(me);
        Post target = exchangePost(postId, userId);
        if (!"ON_SALE".equals(target.getStatus()) && !"RESERVED".equals(target.getStatus())) {
            throw conflict("교환할 수 없는 상태의 글이에요.");
        }

        String other = otherItem == null ? null : otherItem.trim();
        boolean hasOther = other != null && !other.isEmpty();
        if ((offeredPostId != null) == hasOther) throw bad("offeredPostId와 otherItem 중 하나만 보내 주세요.");
        if (hasOther && other.length() > MAX_OTHER_ITEM) throw bad("기타 물건은 100자까지 쓸 수 있어요.");
        String msg = message == null || message.isBlank() ? null : message.trim();
        if (msg != null && msg.length() > MAX_MESSAGE) throw bad("메시지는 1000자까지 보낼 수 있어요.");
        Post offered = offeredPostId == null ? null : checkOffered(offeredPostId, userId, target.getId());

        User author = userRepository.findById(target.getAuthorId()).orElse(null);
        if (!ChatService.canTalkTo(author)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "대화할 수 없는 상대예요.");
        }
        if (blockRepository.eitherBlocked(userId, target.getAuthorId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "차단한(또는 나를 차단한) 사용자와는 대화할 수 없어요.");
        }

        ChatRoom room = openRoom(target, userId);
        if (proposalRepository.existsByChatRoomIdAndStatus(room.getId(), "PENDING")) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_EXISTS", "이미 대기 중인 교환 제안이 있어요.");
        }

        ExchangeProposal p = proposalRepository.save(new ExchangeProposal(room.getId(), target.getId(), userId,
                offeredPostId, hasOther ? other : null));

        ChatMessage card = messageRepository.save(ChatMessage.proposalCard(room.getId(), userId, msg, p.getId()));
        room.touchLastMessage(card.getCreatedAt());
        room.rejoin(userId);
        room.markRead(userId, card.getId());

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "MESSAGE");
        payload.put("message", mapper.toMessage(card));
        List<Outgoing> events = new ArrayList<>();
        events.add(new Outgoing(receivers(room, userId), payload));

        // 글 작성자에게: "○○님이 교환을 제안했어요 / 상대 물건 ↔ 내 물건" (누르면 채팅방)
        notificationService.notify(target.getAuthorId(), "EXCHANGE", me.getNickname() + "님이 교환을 제안했어요",
                (offered != null ? offered.getTitle() : other) + " ↔ " + target.getTitle(),
                "CHAT_ROOM", room.getId());

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("proposalId", p.getId());
        data.put("chatRoomId", room.getId());
        return new Result(data, events);
    }

    // ================= 수락·거절 (제안받은 글 작성자만) =================
    @Transactional
    public Result act(Long userId, Long proposalId, String action) {
        ExchangeProposal p = proposalRepository.findById(proposalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "교환 제안을 찾을 수 없어요."));
        ChatRoom room = roomRepository.findById(p.getChatRoomId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "채팅방을 찾을 수 없어요."));
        if (!room.isParticipant(userId)) throw forbidden("내 채팅방이 아니에요.");
        if (!room.isOwner(userId)) throw forbidden("제안을 받은 사람만 수락·거절할 수 있어요.");
        if (action == null) throw bad("action이 필요해요.");
        if (!"PENDING".equals(p.getStatus())) throw conflict("이미 처리된 교환 제안이에요.");

        String text;
        switch (action) {
            case "ACCEPT" -> {
                ChatService.checkCanChat(user(userId));
                User partner = userRepository.findById(room.getPartnerId()).orElse(null);
                if (!ChatService.canTalkTo(partner)) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "대화할 수 없는 상대예요.");
                }
                Post target = postRepository.findById(room.getPostId()).orElseThrow(() -> conflict("삭제된 글이에요."));
                if (!"ON_SALE".equals(target.getStatus()) && !"RESERVED".equals(target.getStatus())) {
                    throw conflict("교환할 수 없는 상태의 글이에요.");
                }
                Post offered = null;
                if (p.getOfferedPostId() != null) {
                    offered = postRepository.findById(p.getOfferedPostId()).orElse(null);
                    if (offered == null || !"ON_SALE".equals(offered.getStatus())) {
                        throw conflict("제안받은 물건이 이미 거래 중이거나 삭제됐어요.");
                    }
                }

                // 이 방에 이미 거래가 있으면(약속 확정·온라인 상품) 교환 거래로 바꿈
                Transaction tx = transactionRepository.findByChatRoomIdOrderByIdDesc(room.getId()).stream()
                        .filter(t -> "IN_PROGRESS".equals(t.getStatus())).findFirst().orElse(null);
                if (tx != null) {
                    if (tx.isSellerCompleted() || tx.isPartnerCompleted()) {
                        throw conflict("이미 거래 완료를 누른 거래가 있어요.");
                    }
                    tx.toExchange(p.getOfferedPostId());
                    if (offered != null && "RESERVED".equals(target.getStatus())) offered.setStatus("RESERVED");
                }

                p.accept();
                text = "교환 제안이 수락됐어요.";
            }
            case "REJECT" -> {
                p.reject();
                text = "교환 제안이 거절됐어요.";
            }
            default -> throw bad("action은 ACCEPT 또는 REJECT예요.");
        }

        List<Outgoing> events = new ArrayList<>();
        Map<String, Object> update = new LinkedHashMap<>();
        update.put("type", "EXCHANGE_PROPOSAL_UPDATE");
        update.put("chatRoomId", room.getId());
        update.put("proposal", mapper.toProposal(p));
        events.add(new Outgoing(receivers(room, userId), update));
        events.add(system(room, userId, text));

        // 제안한 사람에게 결과 알림
        String postTitle = postRepository.findById(room.getPostId()).map(Post::getTitle).orElse(null);
        notificationService.notify(room.getPartnerId(), "EXCHANGE",
                "ACCEPT".equals(action) ? "교환 제안이 수락됐어요" : "교환 제안이 거절됐어요",
                postTitle == null ? null : NotificationService.quote(postTitle), "CHAT_ROOM", room.getId());

        return new Result(Map.of("proposal", mapper.toProposal(p)), events);
    }

    // ================= 도우미 =================
    // 교환 글인지, 내 글이 아닌지 확인
    private Post exchangePost(Long postId, Long userId) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));
        if (!"OFFER".equals(post.getDirection()) || !post.getMethods().contains("EXCHANGE")) {
            throw conflict("교환 글이 아니에요.");
        }
        if (post.getAuthorId().equals(userId)) throw bad("내 글에는 교환을 제안할 수 없어요.");
        return post;
    }

    // 내가 내놓은 판매 중인 글만 제안 가능
    private Post checkOffered(Long offeredPostId, Long userId, Long targetId) {
        Post offered = postRepository.findById(offeredPostId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "제안할 글을 찾을 수 없어요."));
        if (!offered.getAuthorId().equals(userId)) throw forbidden("내 글만 제안할 수 있어요.");
        if (offered.getId().equals(targetId) || !"OFFER".equals(offered.getDirection())
                || !"ON_SALE".equals(offered.getStatus())) {
            throw conflict("판매 중인 내 글만 제안할 수 있어요.");
        }
        return offered;
    }

    // 채팅방 만들기/열기 (채팅방 만들기 API와 같은 규칙)
    private ChatRoom openRoom(Post post, Long userId) {
        Optional<ChatRoom> existing = roomRepository.findByPostIdAndPartnerId(post.getId(), userId);
        if (existing.isPresent()) {
            ChatRoom room = existing.get();
            room.rejoin(userId);
            return room;
        }
        ChatRoom room = roomRepository.save(new ChatRoom(post.getId(), post.getAuthorId(), userId));
        post.setChatCount(post.getChatCount() + 1);
        // 온라인 상품(나눔 제외)은 채팅방이 생길 때 거래도 같이 생성
        boolean giveaway = post.getMethods().contains("SELL") && post.getPrice() != null && post.getPrice() == 0;
        if (post.isOnline() && !giveaway) {
            transactionRepository.save(new Transaction(post.getId(), room.getId(),
                    room.getOwnerId(), room.getPartnerId(), AppointmentService.kindOf(post)));
        }
        return room;
    }

    private Outgoing system(ChatRoom room, Long actorId, String text) {
        ChatMessage m = messageRepository.save(new ChatMessage(room.getId(), null, "SYSTEM", text));
        room.touchLastMessage(m.getCreatedAt());
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "MESSAGE");
        payload.put("message", mapper.toMessage(m));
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

    // 태그 비교용: 공백 빼고 소문자
    private static String norm(String tag) {
        return tag == null ? "" : tag.replaceAll("\\s+", "").toLowerCase();
    }

    private User user(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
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
