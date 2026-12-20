package com.sujeong.market.auth;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.freetime.FreeTimeRepository;
import com.sujeong.market.meta.MetaController;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostLikeRepository;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.review.ReviewRepository;
import com.sujeong.market.trade.TransactionService;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private static final String IMAGE_PREFIX = "https://res.cloudinary.com/o7vmjg6n/";

    private final UserRepository userRepository;
    private final PostRepository postRepository;
    private final PostLikeRepository likeRepository;
    private final ReverifyPolicy reverifyPolicy;
    private final FreeTimeRepository freeTimeRepository;
    private final TransactionService transactionService;
    private final ReviewRepository reviewRepository;

    public UserController(UserRepository userRepository, PostRepository postRepository,
                          PostLikeRepository likeRepository, ReverifyPolicy reverifyPolicy,
                          FreeTimeRepository freeTimeRepository, TransactionService transactionService,
                          ReviewRepository reviewRepository) {
        this.userRepository = userRepository;
        this.postRepository = postRepository;
        this.likeRepository = likeRepository;
        this.reverifyPolicy = reverifyPolicy;
        this.freeTimeRepository = freeTimeRepository;
        this.transactionService = transactionService;
        this.reviewRepository = reviewRepository;
    }

    // 바뀐 필드만 보냄. 안 보낸(null) 필드는 그대로 둠. profileImageUrl·bio는 ""를 보내면 지워짐.
    public record UpdateRequest(String profileImageUrl, String nickname,
                                List<String> departments, String campus, String bio) {}

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }

    @GetMapping("/nickname-check")
    public ApiResponse<Map<String, Object>> nicknameCheck(@RequestParam String nickname) {
        if (!nickname.matches("^[가-힣a-zA-Z0-9]{2,10}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT",
                    "닉네임은 2~10자, 한글·영문·숫자만 가능해요.");
        }
        return ApiResponse.ok(Map.of("available", !userRepository.existsByNickname(nickname)));
    }

    // ================= 내 정보 =================
    @GetMapping("/me")
    @Transactional
    public ApiResponse<Map<String, Object>> me(HttpServletRequest request) {
        User user = currentUser(request);
        user.touchLastSeen();   // 앱을 켤 때 부르므로 마지막 접속으로 사용
        return ApiResponse.ok(toMe(user));
    }

    // ================= 프로필 수정 =================
    @PatchMapping("/me")
    @Transactional
    public ApiResponse<Map<String, Object>> updateMe(@RequestBody UpdateRequest req,
                                                     HttpServletRequest request) {
        User user = currentUser(request);

        if (req.nickname() != null) {
            String nickname = req.nickname();
            if (!nickname.matches("^[가-힣a-zA-Z0-9]{2,10}$")) {
                throw bad("닉네임은 2~10자, 한글·영문·숫자만 가능해요.");
            }
            if (!nickname.equals(user.getNickname()) && userRepository.existsByNickname(nickname)) {
                throw new ApiException(HttpStatus.CONFLICT, "ALREADY_EXISTS", "이미 사용 중인 닉네임이에요.");
            }
            user.changeNickname(nickname);
        }

        if (req.departments() != null) {
            LinkedHashSet<String> codes = new LinkedHashSet<>();
            for (String code : req.departments()) {
                if (code == null || MetaController.departmentName(code) == null) {
                    throw bad("학과 값이 올바르지 않아요.");
                }
                codes.add(code);
            }
            if (codes.isEmpty() || codes.size() > 3) throw bad("학과는 1~3개까지 고를 수 있어요.");
            user.changeDepartments(String.join(",", codes));
        }

        if (req.campus() != null) {
            if (!"SUJEONG".equals(req.campus()) && !"UNJEONG".equals(req.campus())) {
                throw bad("campus가 올바르지 않아요.");
            }
            user.changeCampus(req.campus());
        }

        if (req.profileImageUrl() != null) {
            String url = req.profileImageUrl();
            if (url.isEmpty()) {
                user.changeProfileImageUrl(null);
            } else {
                if (!url.startsWith(IMAGE_PREFIX) || url.length() > 500) throw bad("이미지 주소가 올바르지 않아요.");
                user.changeProfileImageUrl(url);
            }
        }

        if (req.bio() != null) {
            if (req.bio().length() > 100) throw bad("한 줄 소개는 100자까지 가능해요.");
            user.changeBio(req.bio().isEmpty() ? null : req.bio());
        }

        return ApiResponse.ok(toMe(user));
    }

    // ================= 상대 프로필 =================
    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> profile(@PathVariable Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "사용자를 찾을 수 없어요."));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("id", user.getId());
        data.put("profileImageUrl", user.getProfileImageUrl());
        data.put("nickname", user.getNickname());
        data.put("departments", Arrays.asList(user.getDepartments().split(",")));
        data.put("campus", user.getCampus());
        data.put("lastSeenAt", lastSeen(user));
        data.put("completedCount", user.getCompletedCount());
        data.put("cancelCount", user.getCancelCount());
        data.put("reviewCount", reviewRepository.countByTargetId(user.getId()));
        data.put("bio", user.getBio());
        return ApiResponse.ok(data);
    }

    // ================= 도우미 =================
    private User currentUser(HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
    }

    private static String lastSeen(User user) {
        LocalDateTime t = user.getLastSeenAt() != null ? user.getLastSeenAt() : user.getCreatedAt();
        return PostCardMapper.iso(t);
    }

    private static String isoOrNull(LocalDateTime t) {
        return t == null ? null : PostCardMapper.iso(t);
    }

    private Map<String, Object> toMe(User user) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("id", user.getId());
        data.put("studentId", user.getStudentId());
        data.put("profileImageUrl", user.getProfileImageUrl());
        data.put("nickname", user.getNickname());
        data.put("departments", Arrays.asList(user.getDepartments().split(",")));
        data.put("campus", user.getCampus());
        data.put("bio", user.getBio());
        data.put("completedCount", user.getCompletedCount());
        data.put("cancelCount", user.getCancelCount());
        data.put("reviewCount", reviewRepository.countByTargetId(user.getId()));
        data.put("freeTimeRegistered", freeTimeRepository.existsByUserId(user.getId()));
        data.put("verifyStatus", user.getVerifyStatus());
        data.put("isReverifyPeriod", reverifyPolicy.isPeriod(user));

        long myPosts = postRepository.findAll().stream()
                .filter(p -> user.getId().equals(p.getAuthorId())).count();
        Map<String, Long> trade = transactionService.counts(user.getId());
        Map<String, Object> counts = new LinkedHashMap<>();
        counts.put("myPosts", myPosts);
        counts.put("sold", trade.get("sold"));
        counts.put("rentManage", trade.get("rentManage"));
        counts.put("purchases", trade.get("purchases"));
        counts.put("likes", likeRepository.findByUserIdOrderByCreatedAtDescIdDesc(user.getId()).size());
        data.put("counts", counts);

        // 정지 계정일 때만 정지 정보를 줌
        Map<String, Object> suspension = null;
        if ("SUSPENDED".equals(user.getVerifyStatus())) {
            suspension = new LinkedHashMap<>();
            suspension.put("reason", user.getSuspensionReason());
            suspension.put("startedAt", isoOrNull(user.getSuspendedAt()));
            suspension.put("until", isoOrNull(user.getSuspendedUntil()));
        }
        data.put("suspension", suspension);
        return data;
    }
}