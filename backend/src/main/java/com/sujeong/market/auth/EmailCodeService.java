package com.sujeong.market.auth;

import com.sujeong.market.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class EmailCodeService {

    private static final String DEV_CODE = "123456";
    private static final int EXPIRE_MINUTES = 5;

    private record CodeEntry(String code, LocalDateTime expiresAt) {}
    private record VerifiedEntry(String studentId, LocalDateTime expiresAt) {}

    private final Map<String, CodeEntry> codes = new ConcurrentHashMap<>();
    private final Map<String, VerifiedEntry> verifiedTokens = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();

    /** 코드를 만들어 저장. 지금은 개발용이라 항상 123456 (메일 발송은 나중에 연결) */
    public void sendCode(String studentId) {
        String code = DEV_CODE;
        codes.put(studentId, new CodeEntry(code, LocalDateTime.now().plusMinutes(EXPIRE_MINUTES)));
        System.out.println("[개발용] 인증 코드 " + studentId + " -> " + code);
    }

    /** 코드 확인 후 verifiedToken 발급 */
    public String verify(String studentId, String code) {
        CodeEntry entry = codes.get(studentId);
        if (entry == null || entry.expiresAt().isBefore(LocalDateTime.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CODE_EXPIRED", "인증 코드가 만료됐어요. 다시 받아주세요.");
        }
        if (!entry.code().equals(code)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CODE_MISMATCH", "인증 코드가 맞지 않아요.");
        }
        codes.remove(studentId);
        String token = UUID.randomUUID().toString();
        verifiedTokens.put(token, new VerifiedEntry(studentId, LocalDateTime.now().plusMinutes(30)));
        return token;
    }

    /** 가입 때 verifiedToken으로 학번을 꺼냄 (한 번 쓰면 사라짐) */
    public String consumeVerifiedToken(String token) {
        VerifiedEntry entry = verifiedTokens.remove(token);
        if (entry == null || entry.expiresAt().isBefore(LocalDateTime.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CODE_EXPIRED", "인증이 만료됐어요. 처음부터 다시 진행해주세요.");
        }
        return entry.studentId();
    }
}