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

// 명세 5번 교환 제안
@RestController
public class ExchangeController {

    private final ExchangeService exchangeService;
    private final ChatSessionRegistry registry;

    public ExchangeController(ExchangeService exchangeService, ChatSessionRegistry registry) {
        this.exchangeService = exchangeService;
        this.registry = registry;
    }

    public record ProposeRequest(Long offeredPostId, String otherItem, String message) {}
    public record ActionRequest(String action) {}

    @GetMapping("/api/posts/{id}/exchange-candidates")
    public ApiResponse<Map<String, Object>> candidates(@PathVariable Long id, HttpServletRequest request) {
        return ApiResponse.ok(exchangeService.candidates(userId(request), id));
    }

    @PostMapping("/api/posts/{id}/exchange-proposals")
    public ApiResponse<Map<String, Object>> propose(@PathVariable Long id, @RequestBody ProposeRequest req,
                                                    HttpServletRequest request) {
        if (req == null) throw bad();
        ExchangeService.Result r = exchangeService.propose(userId(request), id,
                req.offeredPostId(), req.otherItem(), req.message());
        broadcast(r);
        return ApiResponse.ok(r.data());
    }

    @PatchMapping("/api/exchange-proposals/{id}")
    public ApiResponse<Map<String, Object>> act(@PathVariable Long id, @RequestBody ActionRequest req,
                                                HttpServletRequest request) {
        if (req == null) throw bad();
        ExchangeService.Result r = exchangeService.act(userId(request), id, req.action());
        broadcast(r);
        return ApiResponse.ok(r.data());
    }

    // 저장이 끝난 뒤 실시간으로 보냄
    private void broadcast(ExchangeService.Result r) {
        for (ExchangeService.Outgoing o : r.events()) {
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
