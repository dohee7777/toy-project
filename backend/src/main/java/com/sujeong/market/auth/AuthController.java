package com.sujeong.market.auth;

import com.sujeong.market.push.PushTokenRepository;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final EmailCodeService emailCodeService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtProvider jwtProvider;
    private final RevokedTokenStore revokedTokenStore;
    private final PushTokenRepository pushTokenRepository;

    public AuthController(EmailCodeService emailCodeService,
                          UserRepository userRepository,
                          PasswordEncoder passwordEncoder,
                          JwtProvider jwtProvider,
                          RevokedTokenStore revokedTokenStore,
                          PushTokenRepository pushTokenRepository) {
        this.emailCodeService = emailCodeService;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtProvider = jwtProvider;
        this.revokedTokenStore = revokedTokenStore;
        this.pushTokenRepository = pushTokenRepository;
    }

    @PostMapping("/email-code")
    public ApiResponse<Map<String, Object>> sendCode(@RequestBody Map<String, String> body) {
        String studentId = body.get("studentId");
        if (studentId == null || !studentId.matches("\\d{8}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STUDENT_ID", "학번은 8자리 숫자예요.");
        }
        int year = Integer.parseInt(studentId.substring(0, 4));
        if (year < 2000 || year > java.time.Year.now().getValue()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_ELIGIBLE", "가입 대상이 아니에요.");
        }
        if (userRepository.existsByStudentId(studentId)) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_REGISTERED", "이미 가입된 학번이에요.");
        }
        emailCodeService.sendCode(studentId);
        return ApiResponse.ok(Map.of("sent", true));
    }

    @PostMapping("/email-code/verify")
    public ApiResponse<Map<String, Object>> verify(@RequestBody Map<String, String> body) {
        String token = emailCodeService.verify(body.get("studentId"), body.get("code"));
        return ApiResponse.ok(Map.of("verifiedToken", token));
    }

    @PostMapping("/signup")
    @SuppressWarnings("unchecked")
    public ApiResponse<Map<String, Object>> signup(@RequestBody Map<String, Object> body) {
        String verifiedToken = (String) body.get("verifiedToken");
        String password = (String) body.get("password");
        String nickname = (String) body.get("nickname");
        String campus = (String) body.get("campus");
        List<String> departments = (List<String>) body.get("departments");
        Object agreed = body.get("agreedTerms");

        if (!Boolean.TRUE.equals(agreed)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "약관에 동의해야 해요.");
        }
        if (password == null || !password.matches("^(?=.*[A-Za-z])(?=.*\\d).{8,64}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "비밀번호는 영문·숫자를 섞어 8자 이상 64자 이하예요.");
        }
        if (nickname == null || !nickname.matches("^[가-힣a-zA-Z0-9]{2,10}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "닉네임은 2~10자, 한글·영문·숫자만 가능해요.");
        }
        if (departments == null || departments.isEmpty() || departments.size() > 3) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "학과는 1~3개 선택해요.");
        }
        if (!"SUJEONG".equals(campus) && !"UNJEONG".equals(campus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "캠퍼스 값이 올바르지 않아요.");
        }
        if (userRepository.existsByNickname(nickname)) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_EXISTS", "이미 사용 중인 닉네임이에요.");
        }

        String studentId = emailCodeService.consumeVerifiedToken(verifiedToken);
        if (userRepository.existsByStudentId(studentId)) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_REGISTERED", "이미 가입된 학번이에요.");
        }

        User user = userRepository.save(new User(
                studentId,
                passwordEncoder.encode(password),
                nickname,
                String.join(",", departments),
                campus));

        return ApiResponse.ok(tokenResponse(user));
    }

    @PostMapping("/login")
    public ApiResponse<Map<String, Object>> login(@RequestBody Map<String, String> body) {
        String studentId = body.get("studentId");
        String password = body.get("password");
        User user = studentId == null ? null : userRepository.findByStudentId(studentId).orElse(null);
        // 탈퇴한 계정은 없는 계정처럼 처리
        if (user == null || "WITHDRAWN".equals(user.getVerifyStatus())
                || password == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "LOGIN_FAILED", "학번 또는 비밀번호가 맞지 않아요.");
        }
        return ApiResponse.ok(tokenResponse(user));
    }

    @PostMapping("/refresh")
    public ApiResponse<Map<String, Object>> refresh(@RequestBody Map<String, String> body) {
        String refreshToken = body.get("refreshToken");
        if (refreshToken != null && revokedTokenStore.isRevoked(refreshToken)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요.");
        }
        Long userId;
        try {
            userId = jwtProvider.parse(refreshToken, "refresh");
        } catch (Exception e) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
        if ("WITHDRAWN".equals(user.getVerifyStatus())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요.");
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("accessToken", jwtProvider.createAccessToken(user.getId()));
        data.put("refreshToken", jwtProvider.createRefreshToken(user.getId()));
        return ApiResponse.ok(data);
    }

    @PostMapping("/logout")
    public ApiResponse<Map<String, Object>> logout(@RequestBody Map<String, String> body,
                                                   jakarta.servlet.http.HttpServletRequest request) {
        String refreshToken = body.get("refreshToken");
        if (refreshToken != null && !refreshToken.isBlank()) {
            revokedTokenStore.revoke(refreshToken);
        }
        // ⭐ 로그아웃하면 이 기기로 푸시가 안 가게 토큰 삭제
        Object userId = request.getAttribute(AuthInterceptor.USER_ID);
        if (userId instanceof Long id) pushTokenRepository.deleteById(id);
        return ApiResponse.ok(Map.of("loggedOut", true));
    }

    private Map<String, Object> tokenResponse(User user) {
        Map<String, Object> userMap = new LinkedHashMap<>();
        userMap.put("id", user.getId());
        userMap.put("studentId", user.getStudentId());
        userMap.put("nickname", user.getNickname());
        userMap.put("departments", Arrays.asList(user.getDepartments().split(",")));
        userMap.put("campus", user.getCampus());
        userMap.put("verifyStatus", user.getVerifyStatus());

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("accessToken", jwtProvider.createAccessToken(user.getId()));
        data.put("refreshToken", jwtProvider.createRefreshToken(user.getId()));
        data.put("user", userMap);
        data.put("verifyStatus", user.getVerifyStatus());
        return data;
    }
}