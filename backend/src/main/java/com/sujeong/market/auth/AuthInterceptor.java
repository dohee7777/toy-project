package com.sujeong.market.auth;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class AuthInterceptor implements HandlerInterceptor {

    public static final String USER_ID = "userId";

    private final JwtProvider jwtProvider;
    private final UserRepository userRepository;

    public AuthInterceptor(JwtProvider jwtProvider, UserRepository userRepository) {
        this.jwtProvider = jwtProvider;
        this.userRepository = userRepository;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if ("OPTIONS".equals(request.getMethod())) {
            return true;
        }
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "로그인이 필요해요.");
        }
        Long userId;
        java.util.Date issuedAt;
        try {
            userId = jwtProvider.parse(header.substring(7), "access");
            issuedAt = jwtProvider.issuedAt(header.substring(7));
        } catch (Exception e) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "로그인이 만료됐어요.");
        }

        // 탈퇴한 계정은 이미 받은 토큰이 있어도 쓸 수 없음
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || "WITHDRAWN".equals(user.getVerifyStatus())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요.");
        }
        // ⭐ 다른 기기에서 새 기기 인증을 해서 이 기기는 로그아웃됨
        if (!user.acceptsTokenIssuedAt(issuedAt)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다른 기기에서 로그인해서 로그아웃됐어요.");
        }

        request.setAttribute(USER_ID, userId);
        return true;
    }
}