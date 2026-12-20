package com.sujeong.market.chat;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.Collection;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

// 접속 중인 WebSocket 연결 목록. 사람(userId)별로 여러 기기 연결 가능
@Component
public class ChatSessionRegistry {

    private static final Logger log = LoggerFactory.getLogger(ChatSessionRegistry.class);

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    // userId → (연결 id → 연결)
    private final Map<Long, Map<String, WebSocketSession>> sessions = new ConcurrentHashMap<>();

    public void add(Long userId, WebSocketSession session) {
        // 여러 곳에서 동시에 보내도 안전하게 감쌈
        WebSocketSession safe = new ConcurrentWebSocketSessionDecorator(session, 10_000, 512 * 1024);
        sessions.computeIfAbsent(userId, k -> new ConcurrentHashMap<>()).put(session.getId(), safe);
    }

    public void remove(Long userId, WebSocketSession session) {
        Map<String, WebSocketSession> mine = sessions.get(userId);
        if (mine == null) return;
        mine.remove(session.getId());
        if (mine.isEmpty()) sessions.remove(userId, mine);
    }

    // 지금 WebSocket으로 접속해 있는지 (채팅 푸시는 접속 안 한 사람에게만)
    public boolean isOnline(Long userId) {
        Map<String, WebSocketSession> mine = sessions.get(userId);
        return mine != null && !mine.isEmpty();
    }

    // 여러 사람에게 보내기 (그 사람의 모든 기기)
    public void sendToUsers(Collection<Long> userIds, Map<String, Object> payload) {
        String json = objectMapper.writeValueAsString(payload);
        for (Long userId : userIds) {
            Map<String, WebSocketSession> mine = sessions.get(userId);
            if (mine == null) continue;
            for (WebSocketSession s : mine.values()) sendRaw(s, json);
        }
    }

    // 연결 하나에만 보내기 (에러 응답용)
    public void sendToSession(Long userId, String sessionId, Map<String, Object> payload) {
        Map<String, WebSocketSession> mine = sessions.get(userId);
        if (mine == null) return;
        WebSocketSession s = mine.get(sessionId);
        if (s != null) sendRaw(s, objectMapper.writeValueAsString(payload));
    }

    private void sendRaw(WebSocketSession s, String json) {
        if (!s.isOpen()) return;
        try {
            s.sendMessage(new TextMessage(json));
        } catch (Exception e) {
            log.warn("웹소켓 전송 실패: session={}", s.getId());
        }
    }
}