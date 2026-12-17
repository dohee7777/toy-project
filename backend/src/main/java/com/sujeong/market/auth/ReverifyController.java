package com.sujeong.market.auth;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

// 재인증 (AU-01). 정지·졸업·재인증 필요 계정도 부를 수 있어야 해서 인증 검사는 토큰만 확인함.
@RestController
@RequestMapping("/api/auth/reverify")
public class ReverifyController {

    private final UserRepository userRepository;
    private final EmailCodeService emailCodeService;
    private final ReverifyPolicy reverifyPolicy;

    public ReverifyController(UserRepository userRepository, EmailCodeService emailCodeService,
                              ReverifyPolicy reverifyPolicy) {
        this.userRepository = userRepository;
        this.emailCodeService = emailCodeService;
        this.reverifyPolicy = reverifyPolicy;
    }

    // ================= 재인증 상태 =================
    @GetMapping("/status")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> status(HttpServletRequest request) {
        User user = currentUser(request);
        LocalDate due = reverifyPolicy.dueDate(user);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("verifyStatus", user.getVerifyStatus());
        data.put("isReverifyPeriod", reverifyPolicy.isPeriod(user));
        data.put("dueDate", due == null ? null : due.toString());
        return ApiResponse.ok(data);
    }

    // ================= 코드 발송 =================
    @PostMapping("/email-code")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> sendCode(HttpServletRequest request) {
        User user = currentUser(request);
        checkCanReverify(user);
        emailCodeService.sendCode(user.getStudentId());
        return ApiResponse.ok(Map.of("sent", true));
    }

    // ================= 코드 확인 =================
    @PostMapping("/verify")
    @Transactional
    public ApiResponse<Map<String, Object>> verify(@RequestBody Map<String, String> body,
                                                   HttpServletRequest request) {
        User user = currentUser(request);
        checkCanReverify(user);

        String code = body.get("code");
        if (code == null || code.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "인증 코드를 입력해 주세요.");
        }
        // 코드가 맞는지만 확인하고, 가입용 토큰은 바로 버림
        String token = emailCodeService.verify(user.getStudentId(), code);
        emailCodeService.consumeVerifiedToken(token);

        user.markReverified();

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("verifyStatus", user.getVerifyStatus());
        return ApiResponse.ok(data);
    }

    // ================= 도우미 =================
    private User currentUser(HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
    }

    // 정지·졸업 계정은 재인증 대상이 아님
    private void checkCanReverify(User user) {
        String vs = user.getVerifyStatus();
        if ("SUSPENDED".equals(vs)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "이용이 정지된 계정이에요.");
        }
        if ("GRADUATED".equals(vs)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_GRADUATED", "졸업한 계정은 재인증할 수 없어요.");
        }
        if ("WITHDRAWN".equals(vs)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요.");
        }
    }
}