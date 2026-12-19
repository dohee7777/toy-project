package com.sujeong.market.trade;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.chat.ChatSessionRegistry;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

// 명세 6번 거래 + 8번 거래 내역
@RestController
public class TransactionController {

    private final TransactionService transactionService;
    private final ChatSessionRegistry registry;

    public TransactionController(TransactionService transactionService, ChatSessionRegistry registry) {
        this.transactionService = transactionService;
        this.registry = registry;
    }

    @PostMapping("/api/transactions/{id}/complete")
    public ApiResponse<Map<String, Object>> complete(@PathVariable Long id, HttpServletRequest request) {
        return send(transactionService.complete(userId(request), id));
    }

    @PostMapping("/api/transactions/{id}/return")
    public ApiResponse<Map<String, Object>> returned(@PathVariable Long id, HttpServletRequest request) {
        return send(transactionService.returned(userId(request), id));
    }

    @PostMapping("/api/chat-rooms/{id}/select-recipient")
    public ApiResponse<Map<String, Object>> selectRecipient(@PathVariable Long id, HttpServletRequest request) {
        return send(transactionService.selectRecipient(userId(request), id));
    }

    @GetMapping("/api/users/me/transactions")
    public ApiResponse<Map<String, Object>> list(@RequestParam(required = false) String type,
                                                 @RequestParam(required = false) String status,
                                                 @RequestParam(required = false) String q,
                                                 @RequestParam(required = false) String cursor,
                                                 @RequestParam(defaultValue = "20") int size,
                                                 HttpServletRequest request) {
        return ApiResponse.ok(transactionService.list(userId(request), type, status, q, cursor, size));
    }

    // 저장이 끝난 뒤 실시간으로 보냄
    private ApiResponse<Map<String, Object>> send(TransactionService.Result r) {
        for (TransactionService.Outgoing o : r.events()) {
            registry.sendToUsers(o.receivers(), o.payload());
        }
        return ApiResponse.ok(r.data());
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute(AuthInterceptor.USER_ID);
    }
}