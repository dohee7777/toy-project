package com.sujeong.market.notification;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

// 명세 8번 알림 (NT-01, HM-01 새 알림 여부, MY-05 알림 설정)
@RestController
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping("/api/notifications")
    public ApiResponse<Map<String, Object>> list(@RequestParam(required = false) String cursor,
                                                 @RequestParam(defaultValue = "20") int size,
                                                 HttpServletRequest request) {
        return ApiResponse.ok(notificationService.list(userId(request), cursor, size));
    }

    @GetMapping("/api/notifications/unread-count")
    public ApiResponse<Map<String, Object>> unreadCount(HttpServletRequest request) {
        return ApiResponse.ok(Map.of("count", notificationService.unreadCount(userId(request))));
    }

    @PatchMapping("/api/notifications/{id}/read")
    public ApiResponse<Object> read(@PathVariable Long id, HttpServletRequest request) {
        notificationService.read(userId(request), id);
        return ApiResponse.ok(null);
    }

    @PatchMapping("/api/notifications/read-all")
    public ApiResponse<Object> readAll(HttpServletRequest request) {
        notificationService.readAll(userId(request));
        return ApiResponse.ok(null);
    }

    @GetMapping("/api/users/me/notification-settings")
    public ApiResponse<Map<String, Object>> settings(HttpServletRequest request) {
        return ApiResponse.ok(notificationService.settings(userId(request)));
    }

    @PatchMapping("/api/users/me/notification-settings")
    public ApiResponse<Map<String, Object>> updateSettings(@RequestBody(required = false) NotificationService.Settings req,
                                                           HttpServletRequest request) {
        return ApiResponse.ok(notificationService.updateSettings(userId(request), req));
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute(AuthInterceptor.USER_ID);
    }
}
