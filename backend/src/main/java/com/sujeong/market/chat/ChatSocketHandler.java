package com.sujeong.market.chat;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.notification.NotificationService;
import com.sujeong.market.push.PushService;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 명세 6번 WebSocket: 앱 → 서버 SEND·READ, 서버 → 앱 MESSAGE·READ_ACK (+ 실패 시 ERROR)
@Component
public class ChatSocketHandler extends TextWebSocketHandler {

    private final ObjectMapper objectMapper = JsonMapper.builder().build();
    private final ChatService chatService;
    private final ChatSessionRegistry registry;
    private final PushService pushService;
    private final NotificationService notificationService;
    private final UserRepository userRepository;

    public ChatSocketHandler(ChatService chatService, ChatSessionRegistry registry, PushService pushService,
                             NotificationService notificationService, UserRepository userRepository) {
        this.chatService = chatService;
        this.registry = registry;
        this.pushService = pushService;
        this.notificationService = notificationService;
        this.userRepository = userRepository;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        registry.add(userId(session), session);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        registry.remove(userId(session), session);
    }

    @Override
    @SuppressWarnings("unchecked")
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        Long userId = userId(session);

        Map<String, Object> in;
        try {
            in = objectMapper.readValue(message.getPayload(), Map.class);
        } catch (Exception e) {
            sendError(userId, session, "INVALID_INPUT", "메시지 형식이 올바르지 않아요.");
            return;
        }

        String type = in.get("type") instanceof String s ? s : "";
        try {
            switch (type) {
                case "SEND" -> {
                    ChatService.SendResult r = chatService.send(userId, toLong(in.get("chatRoomId")),
                            text(in.get("kind")), text(in.get("content")));
                    Map<String, Object> out = new LinkedHashMap<>();
                    out.put("type", "MESSAGE");
                    out.put("message", r.message());
                    registry.sendToUsers(r.receivers(), out);
                    pushChat(userId, r);
                }
                case "READ" -> {
                    ChatService.ReadResult r = chatService.read(userId, toLong(in.get("chatRoomId")),
                            toLong(in.get("lastMessageId")));
                    Map<String, Object> out = new LinkedHashMap<>();
                    out.put("type", "READ_ACK");
                    out.put("chatRoomId", r.chatRoomId());
                    out.put("lastMessageId", r.lastMessageId());
                    registry.sendToUsers(List.of(r.partnerId()), out);   // 상대에게 "여기까지 읽음"
                }
                default -> sendError(userId, session, "INVALID_INPUT", "type은 SEND 또는 READ만 보낼 수 있어요.");
            }
        } catch (ApiException e) {
            sendError(userId, session, e.getCode(), e.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            sendError(userId, session, "INTERNAL_ERROR", "서버 오류가 발생했어요.");
        }
    }

    private void sendError(Long userId, WebSocketSession session, String code, String message) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("type", "ERROR");
        out.put("code", code);
        out.put("message", message);
        registry.sendToSession(userId, session.getId(), out);
    }

    private static Long userId(WebSocketSession session) {
        return (Long) session.getAttributes().get(AuthInterceptor.USER_ID);
    }

    private static Long toLong(Object o) {
        return o instanceof Number n ? n.longValue() : null;
    }

    private static String text(Object o) {
        return o instanceof String s ? s : null;
    }

    // ⭐ 채팅 푸시: 상대가 앱을 안 켜고 있으면(WebSocket 접속 없음) 폰으로 알림
    // 제목은 보낸 사람 닉네임, 내용은 메시지(사진이면 "사진을 보냈어요"). 알림 설정 chat을 끄면 안 보냄
    private void pushChat(Long senderId, ChatService.SendResult r) {
        try {
            Map<String, Object> m = r.message();
            for (Long to : r.receivers()) {
                if (to.equals(senderId) || registry.isOnline(to) || !notificationService.chatAllowed(to)) continue;
                String nickname = userRepository.findById(senderId).map(User::getNickname).orElse("새 메시지");
                String body = "IMAGE".equals(m.get("kind")) ? "사진을 보냈어요" : String.valueOf(m.get("content"));
                if (body.length() > 100) body = body.substring(0, 100) + "…";
                Map<String, Object> data = new LinkedHashMap<>();
                data.put("kind", "CHAT");
                data.put("chatRoomId", m.get("chatRoomId"));
                data.put("messageId", m.get("id"));
                pushService.send(to, nickname, body, data);
            }
        } catch (Exception ignored) {
            // 푸시 실패는 채팅에 영향 없음
        }
    }

}