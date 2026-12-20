package com.sujeong.market.push;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

// ⭐ 푸시 토큰 등록 (명세 9번). POST /users/me/push-token {token}
// 앱이 알림 권한을 받은 뒤 Expo 푸시 토큰(ExponentPushToken[...])을 보냄. 로그인할 때마다 보내도 됨
@RestController
public class PushController {

    private final PushTokenRepository repository;

    public PushController(PushTokenRepository repository) {
        this.repository = repository;
    }

    @PostMapping("/api/users/me/push-token")
    @Transactional
    public ApiResponse<Map<String, Object>> register(@RequestBody Map<String, String> body,
                                                     HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        String token = body == null ? null : body.get("token");
        token = token == null ? "" : token.trim();
        if (!(token.startsWith("ExponentPushToken[") || token.startsWith("ExpoPushToken["))
                || !token.endsWith("]") || token.length() > 200) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "푸시 토큰 형식이 올바르지 않아요.");
        }

        // 같은 폰에서 다른 계정으로 로그인했던 경우: 이전 계정에 묶인 같은 토큰은 지움
        for (PushToken old : repository.findByToken(token)) {
            if (!old.getUserId().equals(userId)) repository.delete(old);
        }
        PushToken mine = repository.findById(userId).orElse(null);
        if (mine == null) {
            repository.save(new PushToken(userId, token));
        } else {
            mine.change(token);
        }
        return ApiResponse.ok(Map.of("registered", true));
    }
}
