package com.sujeong.market.chat;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

// 명세 6번 약속
@RestController
public class AppointmentController {

    private final AppointmentService appointmentService;
    private final ChatSessionRegistry registry;

    public AppointmentController(AppointmentService appointmentService, ChatSessionRegistry registry) {
        this.appointmentService = appointmentService;
        this.registry = registry;
    }

    public record ProposeRequest(String date, String time, Integer placeId) {}
    public record ActionRequest(String action, String date, String time, Integer placeId) {}

    @GetMapping("/api/chat-rooms/{id}/appointment-suggestions")
    public ApiResponse<Map<String, Object>> suggestions(@PathVariable Long id, HttpServletRequest request) {
        return ApiResponse.ok(appointmentService.suggestions(userId(request), id));
    }

    @PostMapping("/api/chat-rooms/{id}/appointments")
    public ApiResponse<Map<String, Object>> propose(@PathVariable Long id, @RequestBody ProposeRequest req,
                                                    HttpServletRequest request) {
        if (req == null) throw bad();
        AppointmentService.Result r = appointmentService.propose(userId(request), id,
                req.date(), req.time(), req.placeId());
        broadcast(r);
        return ApiResponse.ok(r.data());
    }

    @PatchMapping("/api/appointments/{id}")
    public ApiResponse<Map<String, Object>> act(@PathVariable Long id, @RequestBody ActionRequest req,
                                                HttpServletRequest request) {
        if (req == null) throw bad();
        AppointmentService.Result r = appointmentService.act(userId(request), id,
                req.action(), req.date(), req.time(), req.placeId());
        broadcast(r);
        return ApiResponse.ok(r.data());
    }

    // 저장이 끝난 뒤 실시간으로 보냄
    private void broadcast(AppointmentService.Result r) {
        for (AppointmentService.Outgoing o : r.events()) {
            registry.sendToUsers(o.receivers(), o.payload());
        }
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute(AuthInterceptor.USER_ID);
    }

    private static ApiException bad() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "요청 형식이 올바르지 않아요.");
    }
}