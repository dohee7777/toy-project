package com.sujeong.market.notification;

import com.sujeong.market.chat.ChatSessionRegistry;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.push.PushService;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 알림 만들기·목록·읽음·설정 (명세 8번)
@Service
public class NotificationService {

    // 설정에서 끌 수 있는 알림 묶음 (명세 MY-05). 나머지(새 학기 시간표·재인증 등)는 끌 수 없음
    private static final List<String> MATCH_TYPES = List.of("MATCH");
    private static final List<String> KEYWORD_TYPES = List.of("KEYWORD");
    private static final List<String> TRADE_TYPES = List.of("APPOINTMENT", "EXCHANGE", "STATUS", "RETURN_DUE", "DEADLINE");

    private final NotificationRepository repository;
    private final NotificationSettingRepository settingRepository;
    private final UserRepository userRepository;
    private final ChatSessionRegistry registry;
    private final PushService pushService;

    public NotificationService(NotificationRepository repository, NotificationSettingRepository settingRepository,
                               UserRepository userRepository, ChatSessionRegistry registry,
                               PushService pushService) {
        this.repository = repository;
        this.settingRepository = settingRepository;
        this.userRepository = userRepository;
        this.registry = registry;
        this.pushService = pushService;
    }

    public record Settings(Boolean chat, Boolean match, Boolean keyword, Boolean trade) {}

    // ================= 알림 만들기 (다른 기능에서 호출) =================
    // 받는 사람이 탈퇴했거나 그 묶음을 껐으면 만들지 않음. 저장이 끝난 뒤 WebSocket으로도 보냄
    @Transactional
    public void notify(Long userId, String type, String title, String content, String targetType, Long targetId) {
        if (userId == null) return;
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || "WITHDRAWN".equals(user.getVerifyStatus())) return;
        if (!allowed(userId, type)) return;

        Notification n = repository.save(new Notification(userId, type, title, content, targetType, targetId));

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "NOTIFICATION");
        payload.put("notification", toMap(n));

        // ⭐ 푸시: 누르면 이동할 곳을 data로 같이 보냄 (알림 목록과 같은 값)
        Map<String, Object> pushData = new LinkedHashMap<>();
        pushData.put("kind", "NOTIFICATION");
        pushData.put("notificationId", n.getId());
        pushData.put("type", type);
        pushData.put("targetType", targetType);
        pushData.put("targetId", targetId);

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    registry.sendToUsers(List.of(userId), payload);
                    pushService.send(userId, title, content, pushData);
                }
            });
        } else {
            registry.sendToUsers(List.of(userId), payload);
            pushService.send(userId, title, content, pushData);
        }
    }

    // 채팅 푸시를 보내도 되는지 (알림 설정 chat)
    public boolean chatAllowed(Long userId) {
        NotificationSetting s = settingRepository.findById(userId).orElse(null);
        return s == null || s.isChat();
    }

    // 알림에 넣을 물건 이름: 길면 자르고 큰따옴표로 감쌈 (개발 전달 문서 알림 문구 기준)
    public static String quote(String title) {
        if (title == null) return "\"\"";
        String t = title.length() > 20 ? title.substring(0, 20) + "…" : title;
        return "\"" + t + "\"";
    }

    // 12월 20일
    public static String day(java.time.LocalDate d) {
        return d.getMonthValue() + "월 " + d.getDayOfMonth() + "일";
    }

    // ================= 알림 목록 =================
    @Transactional(readOnly = true)
    public Map<String, Object> list(Long userId, String cursor, int size) {
        if (size < 1) size = 1;
        if (size > 50) size = 50;
        int offset = parseCursor(cursor);

        List<Notification> all = repository.findByUserIdOrderByIdDesc(userId);
        int total = all.size();
        int from = Math.min(offset, total);
        int to = Math.min(offset + size, total);

        List<Map<String, Object>> items = new ArrayList<>();
        for (Notification n : all.subList(from, to)) items.add(toMap(n));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", items);
        data.put("nextCursor", to < total ? String.valueOf(to) : null);
        return data;
    }

    @Transactional
    public void read(Long userId, Long id) {
        Notification n = repository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "알림을 찾을 수 없어요."));
        if (!n.getUserId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "내 알림이 아니에요.");
        }
        n.markRead();
    }

    @Transactional
    public void readAll(Long userId) {
        for (Notification n : repository.findByUserIdAndReadFalse(userId)) n.markRead();
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return repository.countByUserIdAndReadFalse(userId);
    }

    // ================= 알림 설정 =================
    @Transactional(readOnly = true)
    public Map<String, Object> settings(Long userId) {
        return toMap(settingRepository.findById(userId).orElse(new NotificationSetting(userId)));
    }

    // 보낸 항목만 바꿈
    @Transactional
    public Map<String, Object> updateSettings(Long userId, Settings req) {
        NotificationSetting s = settingRepository.findById(userId)
                .orElseGet(() -> settingRepository.save(new NotificationSetting(userId)));
        if (req != null) {
            if (req.chat() != null) s.setChat(req.chat());
            if (req.match() != null) s.setMatching(req.match());
            if (req.keyword() != null) s.setKeyword(req.keyword());
            if (req.trade() != null) s.setTrade(req.trade());
        }
        return toMap(s);
    }

    // ================= 도우미 =================
    private boolean allowed(Long userId, String type) {
        NotificationSetting s = settingRepository.findById(userId).orElse(null);
        if (s == null) return true;   // 설정을 바꾼 적 없으면 전부 켜짐
        if (MATCH_TYPES.contains(type)) return s.isMatching();
        if (KEYWORD_TYPES.contains(type)) return s.isKeyword();
        if (TRADE_TYPES.contains(type)) return s.isTrade();
        return true;
    }

    static Map<String, Object> toMap(Notification n) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", n.getId());
        m.put("type", n.getType());
        m.put("title", n.getTitle());
        m.put("content", n.getContent());
        m.put("targetType", n.getTargetType());
        m.put("targetId", n.getTargetId());
        m.put("isRead", n.isRead());
        m.put("createdAt", PostCardMapper.iso(n.getCreatedAt()));
        return m;
    }

    private static Map<String, Object> toMap(NotificationSetting s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("chat", s.isChat());
        m.put("match", s.isMatching());
        m.put("keyword", s.isKeyword());
        m.put("trade", s.isTrade());
        return m;
    }

    private static int parseCursor(String cursor) {
        if (cursor == null || cursor.isBlank()) return 0;
        try {
            int offset = Integer.parseInt(cursor);
            if (offset < 0) throw bad();
            return offset;
        } catch (NumberFormatException e) {
            throw bad();
        }
    }

    private static ApiException bad() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "cursor가 올바르지 않아요.");
    }
}
