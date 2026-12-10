package com.sujeong.market.auth;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth/password-reset")
public class PasswordResetController {

    private final EmailCodeService emailCodeService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public PasswordResetController(EmailCodeService emailCodeService,
                                   UserRepository userRepository,
                                   PasswordEncoder passwordEncoder) {
        this.emailCodeService = emailCodeService;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/email-code")
    public ApiResponse<Map<String, Object>> sendCode(@RequestBody Map<String, String> body) {
        String studentId = body.get("studentId");
        if (studentId == null || !studentId.matches("\\d{8}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STUDENT_ID", "학번은 8자리 숫자예요.");
        }
        if (!userRepository.existsByStudentId(studentId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "가입되지 않은 학번이에요.");
        }
        emailCodeService.sendCode(studentId);
        return ApiResponse.ok(Map.of("sent", true));
    }

    @PostMapping("/email-code/verify")
    public ApiResponse<Map<String, Object>> verify(@RequestBody Map<String, String> body) {
        String token = emailCodeService.verify(body.get("studentId"), body.get("code"));
        return ApiResponse.ok(Map.of("resetToken", token));
    }

    @PostMapping
    public ApiResponse<Map<String, Object>> reset(@RequestBody Map<String, String> body) {
        String resetToken = body.get("resetToken");
        String newPassword = body.get("newPassword");
        if (newPassword == null || !newPassword.matches("^(?=.*[A-Za-z])(?=.*\\d).{8,64}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "비밀번호는 영문·숫자를 섞어 8자 이상 64자 이하예요.");
        }
        String studentId = emailCodeService.consumeVerifiedToken(resetToken);
        User user = userRepository.findByStudentId(studentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "가입되지 않은 학번이에요."));
        user.changePasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        return ApiResponse.ok(Map.of("reset", true));
    }
}