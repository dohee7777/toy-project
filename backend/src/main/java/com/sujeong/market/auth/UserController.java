package com.sujeong.market.auth;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserRepository userRepository;

    public UserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/nickname-check")
    public ApiResponse<Map<String, Object>> nicknameCheck(@RequestParam String nickname) {
        if (!nickname.matches("^[가-힣a-zA-Z0-9]{2,10}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT",
                    "닉네임은 2~10자, 한글·영문·숫자만 가능해요.");
        }
        return ApiResponse.ok(Map.of("available", !userRepository.existsByNickname(nickname)));
    }

    @GetMapping("/me")
    public ApiResponse<Map<String, Object>> me(HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("id", user.getId());
        data.put("studentId", user.getStudentId());
        data.put("nickname", user.getNickname());
        data.put("departments", Arrays.asList(user.getDepartments().split(",")));
        data.put("campus", user.getCampus());
        data.put("verifyStatus", user.getVerifyStatus());
        return ApiResponse.ok(data);
    }
}