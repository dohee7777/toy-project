package com.sujeong.market.auth;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.SecureRandom;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class NicknameSuggestionController {

    private final UserRepository userRepository;
    private final SecureRandom random = new SecureRandom();

    public NicknameSuggestionController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    // '수정' + 무작위 세 자리, 중복 없는 값
    @GetMapping("/nickname-suggestion")
    public ApiResponse<Map<String, Object>> suggest() {
        for (int i = 0; i < 50; i++) {
            String nickname = "수정" + String.format("%03d", random.nextInt(1000));
            if (!userRepository.existsByNickname(nickname)) {
                return ApiResponse.ok(Map.of("nickname", nickname));
            }
        }
        throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "닉네임을 만들지 못했어요. 다시 시도해 주세요.");
    }
}