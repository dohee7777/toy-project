package com.sujeong.market.auth;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Component
public class JwtProvider {

    private static final Logger log = LoggerFactory.getLogger(JwtProvider.class);
    // 설정이 없을 때만 쓰는 개발용 키. 실제 키는 application-local.properties(깃에 안 올라감)의 jwt.secret
    private static final String DEV_SECRET = "dev-only-secret-key-change-me-0123456789";
    private static final long ACCESS_MS = 1000L * 60 * 30;            // 30분
    private static final long REFRESH_MS = 1000L * 60 * 60 * 24 * 14; // 14일

    private final SecretKey key;

    public JwtProvider(@Value("${jwt.secret:}") String secret) {
        if (secret == null || secret.isBlank()) {
            log.warn("jwt.secret 설정이 없어서 개발용 키를 씀. 배포 전에 application-local.properties에 jwt.secret을 넣을 것");
            secret = DEV_SECRET;
        }
        if (secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("jwt.secret은 32바이트(영문 32자) 이상이어야 해요.");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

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

    /** 토큰이 발급된 시각 (검증 실패면 예외) */
    public Date issuedAt(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload().getIssuedAt();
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