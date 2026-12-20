package com.sujeong.market.chat;

import com.sujeong.market.block.BlockRepository;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

// WebSocket에서 쓰는 채팅 저장 로직 (메시지 보내기, 읽음)
@Service
public class ChatService {

    private static final String IMAGE_PREFIX = "https://res.cloudinary.com/o7vmjg6n/";
    private static final int MAX_TEXT = 1000;

    private final ChatRoomRepository roomRepository;
    private final ChatMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ChatMessageMapper mapper;
    private final BlockRepository blockRepository;

    public ChatService(ChatRoomRepository roomRepository, ChatMessageRepository messageRepository,
                       UserRepository userRepository, ChatMessageMapper mapper, BlockRepository blockRepository) {
        this.roomRepository = roomRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.mapper = mapper;
        this.blockRepository = blockRepository;
    }

    // message: 명세의 메시지 모양, receivers: MESSAGE를 받을 사람
    public record SendResult(Map<String, Object> message, List<Long> receivers) {}

    // lastMessageId: 실제로 저장된 읽음 위치, partnerId: READ_ACK를 받을 사람
    public record ReadResult(Long chatRoomId, long lastMessageId, Long partnerId) {}

    // ================= 메시지 보내기 =================
    @Transactional
    public SendResult send(Long userId, Long roomId, String kind, String content) {
        if (roomId == null) throw bad("chatRoomId가 필요해요.");
        ChatRoom room = findMyRoom(roomId, userId);

        User me = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
        checkCanChat(me);

        User partner = userRepository.findById(room.partnerOf(userId)).orElse(null);
        if (!canTalkTo(partner)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "대화할 수 없는 상대예요.");
        }
        if (blockRepository.eitherBlocked(userId, room.partnerOf(userId))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CHAT_DISABLED", "차단한(또는 나를 차단한) 사용자와는 대화할 수 없어요.");
        }

        if ("TEXT".equals(kind)) {
            if (content == null || content.isBlank()) throw bad("메시지를 입력해 주세요.");
            if (content.length() > MAX_TEXT) throw bad("메시지는 1000자까지 보낼 수 있어요.");
        } else if ("IMAGE".equals(kind)) {
            if (content == null || !content.startsWith(IMAGE_PREFIX) || content.length() > 500) {
                throw bad("이미지 주소가 올바르지 않아요.");
            }
        } else {
            throw bad("kind는 TEXT 또는 IMAGE만 보낼 수 있어요.");
        }

        ChatMessage m = messageRepository.save(new ChatMessage(roomId, userId, kind, content));
        room.touchLastMessage(m.getCreatedAt());
        room.rejoin(userId);              // 나갔던 사람이 보내면 다시 들어온 것으로
        room.markRead(userId, m.getId()); // 내가 보낸 메시지까지는 읽은 것으로

        // 보낸 사람 + 상대(나가지 않았으면)
        List<Long> receivers = new ArrayList<>();
        receivers.add(userId);
        Long partnerId = room.partnerOf(userId);
        if (!room.hasLeft(partnerId)) receivers.add(partnerId);

        return new SendResult(mapper.toMessage(m), receivers);
    }

    // ================= 읽음 =================
    @Transactional
    public ReadResult read(Long userId, Long roomId, Long lastMessageId) {
        if (roomId == null || lastMessageId == null) throw bad("chatRoomId와 lastMessageId가 필요해요.");
        ChatRoom room = findMyRoom(roomId, userId);

        long latest = messageRepository.findTopByChatRoomIdOrderByIdDesc(roomId)
                .map(ChatMessage::getId).orElse(0L);
        room.markRead(userId, Math.min(lastMessageId, latest));
        return new ReadResult(roomId, room.lastReadIdOf(userId), room.partnerOf(userId));
    }

    // ================= 도우미 =================
    private ChatRoom findMyRoom(Long id, Long userId) {
        ChatRoom room = roomRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "채팅방을 찾을 수 없어요."));
        if (!room.isParticipant(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "내 채팅방이 아니에요.");
        }
        return room;
    }

    static boolean canTalkTo(User u) {
        if (u == null) return false;
        String s = u.getVerifyStatus();
        return !"WITHDRAWN".equals(s) && !"GRADUATED".equals(s) && !"SUSPENDED".equals(s);
    }

    static void checkCanChat(User me) {
        switch (me.getVerifyStatus()) {
            case "SUSPENDED" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "이용이 정지된 계정이에요.");
            case "GRADUATED" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_GRADUATED", "졸업한 계정은 채팅할 수 없어요.");
            case "UNVERIFIED" -> throw new ApiException(HttpStatus.FORBIDDEN, "REVERIFY_REQUIRED", "재인증 후 이용할 수 있어요.");
            default -> { }
        }
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}