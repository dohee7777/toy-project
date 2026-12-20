package com.sujeong.market.push;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// ⭐ 푸시 알림 보내기 (Expo 푸시 서버). 앱이 꺼져 있어도 폰에 알림이 뜸
// 따로 기다리지 않게 비동기로 보냄. 실패해도 알림 목록·채팅에는 영향 없음
// app.push.enabled=false면 안 보냄 (기본 true)
@Service
public class PushService {

    private static final Logger log = LoggerFactory.getLogger(PushService.class);
    private static final String EXPO_URL = "https://exp.host/--/api/v2/push/send";

    private final PushTokenRepository repository;
    private final RestClient client;
    private final boolean enabled;

    public PushService(PushTokenRepository repository, @Value("${app.push.enabled:true}") boolean enabled) {
        this.repository = repository;
        this.enabled = enabled;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.client = RestClient.builder().requestFactory(factory).build();
    }

    // data: 앱이 알림을 눌렀을 때 이동할 곳 (type, targetType, targetId 등)
    @Async
    @SuppressWarnings("unchecked")
    public void send(Long userId, String title, String body, Map<String, Object> data) {
        if (!enabled || userId == null) return;
        PushToken t = repository.findById(userId).orElse(null);
        if (t == null) return;   // 토큰 등록 안 한 사람 (알림 권한 거부 등)

        Map<String, Object> msg = new LinkedHashMap<>();
        msg.put("to", t.getToken());
        msg.put("title", title);
        if (body != null && !body.isBlank()) msg.put("body", body);
        msg.put("sound", "default");
        msg.put("data", data == null ? Map.of() : data);
        try {
            Map<String, Object> res = client.post().uri(EXPO_URL)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(List.of(msg))
                    .retrieve().body(Map.class);
            Object d = res == null ? null : res.get("data");
            Map<String, Object> ticket = d instanceof List<?> list && !list.isEmpty()
                    && list.get(0) instanceof Map<?, ?> m ? (Map<String, Object>) m : null;
            if (ticket != null && "error".equals(ticket.get("status"))) {
                Object details = ticket.get("details");
                String error = details instanceof Map<?, ?> dm ? String.valueOf(dm.get("error")) : "";
                log.warn("푸시 실패: userId={} {} {}", userId, error, ticket.get("message"));
                // 앱 삭제·권한 끔 등으로 더 못 받는 토큰이면 지움
                if ("DeviceNotRegistered".equals(error)) repository.deleteByToken(t.getToken());
            }
        } catch (Exception e) {
            log.warn("푸시 보내기 실패: userId={} {}", userId, e.getMessage());
        }
    }
}
