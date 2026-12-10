package com.sujeong.market.auth;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Component
public class JwtProvider {

    // 개발용 비밀 키 (32자 이상). 실제 배포 전에 설정 파일로 옮길 것
    private static final String SECRET = "dev-only-secret-key-change-me-0123456789";
    private static final long ACCESS_MS = 1000L * 60 * 30;            // 30분
    private static final long REFRESH_MS = 1000L * 60 * 60 * 24 * 14; // 14일

    private final SecretKey key = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));

    public String createAccessToken(Long userId) {
        return create(userId, "access", ACCESS_MS);
    }

    public String createRefreshToken(Long userId) {
        return create(userId, "refresh", REFRESH_MS);
    }

    private String create(Long userId, String type, long ms) {
        Date now = new Date();
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .claim("type", type)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + ms))
                .signWith(key)
                .compact();
    }

    /** 유효하면 userId, 아니면 예외 */
    public Long parse(String token, String expectedType) {
        Claims claims = Jwts.parser().verifyWith(key).build()
                .parseSignedClaims(token).getPayload();
        if (!expectedType.equals(claims.get("type", String.class))) {
            throw new IllegalArgumentException("wrong token type");
        }
        return Long.valueOf(claims.getSubject());
    }
}