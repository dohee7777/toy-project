package com.sujeong.market.auth;

import com.sujeong.market.common.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

// 학교 메일({학번}@sungshin.ac.kr) 인증 코드 (명세 ON-02, PW-01, AU-01)
// app.mail.enabled=true이고 메일 설정(spring.mail.*)이 있으면 실제 메일로 무작위 6자리를 보냄
// 아니면 개발용 고정 코드 123456 (메일은 안 보냄) → 팀 테스트 계정은 이 모드로
@Service
public class EmailCodeService {

    private static final Logger log = LoggerFactory.getLogger(EmailCodeService.class);
    private static final String DEV_CODE = "123456";
    private static final int EXPIRE_MINUTES = 5;
    private static final String DOMAIN = "@sungshin.ac.kr";

    private record CodeEntry(String code, LocalDateTime expiresAt) {}
    private record VerifiedEntry(String studentId, LocalDateTime expiresAt) {}

    private final Map<String, CodeEntry> codes = new ConcurrentHashMap<>();
    private final Map<String, VerifiedEntry> verifiedTokens = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();

    private final JavaMailSender mailSender;   // 메일 설정이 없으면 null
    private final boolean mailEnabled;
    private final String from;

    public EmailCodeService(ObjectProvider<JavaMailSender> mailSender,
                            @Value("${app.mail.enabled:false}") boolean mailEnabled,
                            @Value("${spring.mail.username:}") String from) {
        this.mailSender = mailSender.getIfAvailable();
        this.mailEnabled = mailEnabled && this.mailSender != null;
        this.from = from;
        if (mailEnabled && this.mailSender == null) {
            log.warn("app.mail.enabled=true인데 메일 설정(spring.mail.host 등)이 없어서 개발용 코드 123456을 씀");
        }
        log.info(this.mailEnabled ? "인증 메일: 실제 발송" : "인증 메일: 개발용 고정 코드 123456");
    }

    /** 코드를 만들어 저장하고 메일로 보냄. 보내기에 실패하면 502 EMAIL_SEND_FAILED */
    public void sendCode(String studentId) {
        if (!mailEnabled) {
            codes.put(studentId, new CodeEntry(DEV_CODE, LocalDateTime.now().plusMinutes(EXPIRE_MINUTES)));
            System.out.println("[개발용] 인증 코드 " + studentId + " -> " + DEV_CODE);
            return;
        }
        String code = String.format("%06d", random.nextInt(1_000_000));
        try {
            SimpleMailMessage mail = new SimpleMailMessage();
            if (!from.isBlank()) mail.setFrom("수정마켓 <" + from + ">");
            mail.setTo(studentId + DOMAIN);
            mail.setSubject("[수정마켓] 인증 코드 " + code);
            mail.setText("안녕하세요, 수정마켓이에요.\n\n"
                    + "인증 코드: " + code + "\n\n"
                    + EXPIRE_MINUTES + "분 안에 앱에 입력해 주세요.\n"
                    + "직접 요청하지 않았다면 이 메일은 무시해 주세요.");
            mailSender.send(mail);
        } catch (Exception e) {
            log.warn("인증 메일 발송 실패: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "EMAIL_SEND_FAILED", "메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.");
        }
        // 보내기에 성공했을 때만 코드 저장 (실패하면 예전 코드도 그대로)
        codes.put(studentId, new CodeEntry(code, LocalDateTime.now().plusMinutes(EXPIRE_MINUTES)));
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