package com.sujeong.market.auth;

import com.sujeong.market.push.PushTokenRepository;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.block.BlockRepository;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.keyword.KeywordRepository;
import com.sujeong.market.freetime.FreeTimeRepository;
import com.sujeong.market.notification.NotificationRepository;
import com.sujeong.market.notification.NotificationSettingRepository;
import com.sujeong.market.post.PostLikeRepository;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.trade.TransactionService;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 졸업·탈퇴 (AU-01, MY-05). 둘 다 진행 중인 내 글을 자동으로 마감(CLOSED)함.
@RestController
@RequestMapping("/api/users/me")
public class AccountController {

    // 이미 끝난 글은 그대로 둠
    private static final List<String> KEEP_STATUSES = List.of("SOLD", "DONE", "CLOSED");

    private final UserRepository userRepository;
    private final PostRepository postRepository;
    private final TransactionService transactionService;
    private final FreeTimeRepository freeTimeRepository;
    private final PostLikeRepository likeRepository;
    private final NotificationRepository notificationRepository;
    private final NotificationSettingRepository notificationSettingRepository;
    private final KeywordRepository keywordRepository;
    private final BlockRepository blockRepository;
    private final PushTokenRepository pushTokenRepository;

    public AccountController(UserRepository userRepository, PostRepository postRepository,
                             TransactionService transactionService, FreeTimeRepository freeTimeRepository,
                             PostLikeRepository likeRepository, NotificationRepository notificationRepository,
                             NotificationSettingRepository notificationSettingRepository,
                             KeywordRepository keywordRepository, BlockRepository blockRepository,
                             PushTokenRepository pushTokenRepository) {
        this.userRepository = userRepository;
        this.postRepository = postRepository;
        this.transactionService = transactionService;
        this.freeTimeRepository = freeTimeRepository;
        this.likeRepository = likeRepository;
        this.notificationRepository = notificationRepository;
        this.notificationSettingRepository = notificationSettingRepository;
        this.keywordRepository = keywordRepository;
        this.blockRepository = blockRepository;
        this.pushTokenRepository = pushTokenRepository;
    }

    // ================= 졸업했어요 =================
    @PostMapping("/graduate")
    @Transactional
    public ApiResponse<Map<String, Object>> graduate(HttpServletRequest request) {
        User user = currentUser(request);

        if ("SUSPENDED".equals(user.getVerifyStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "이용이 정지된 계정이에요.");
        }
        user.changeVerifyStatus("GRADUATED");
        closeActivePosts(user.getId());

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("verifyStatus", user.getVerifyStatus());
        return ApiResponse.ok(data);
    }

    // ================= 탈퇴 =================
    @DeleteMapping
    @Transactional
    public ApiResponse<Map<String, Object>> withdraw(
            @RequestParam(defaultValue = "false") boolean confirm,
            HttpServletRequest request) {
        User user = currentUser(request);

        // 진행 중 거래(IN_PROGRESS·RENTING)가 있으면 경고. confirm=true로 다시 보내면 탈퇴
        if (!confirm) {
            long active = transactionService.activeCount(user.getId());
            if (active > 0) {
                throw new ApiException(HttpStatus.CONFLICT, "HAS_ACTIVE_TRANSACTIONS",
                        "진행 중인 거래가 " + active + "건 있어요.");
            }
        }
        user.changeVerifyStatus("WITHDRAWN");
        closeActivePosts(user.getId());

        // 개인정보 정리: 본인만 쓰던 정보는 지움
        // (거래·후기·채팅·신고 기록은 상대방 기록이기도 해서 남기고, 상대 화면에는 "탈퇴" 상태로 보임)
        user.changeProfileImageUrl(null);
        user.changeBio(null);
        freeTimeRepository.deleteByUserId(user.getId());
        likeRepository.deleteByUserId(user.getId());
        notificationRepository.deleteByUserId(user.getId());
        notificationSettingRepository.findById(user.getId()).ifPresent(notificationSettingRepository::delete);
        keywordRepository.deleteByUserId(user.getId());
        blockRepository.deleteByBlockerId(user.getId());
        pushTokenRepository.findById(user.getId()).ifPresent(pushTokenRepository::delete);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("withdrawn", true);
        return ApiResponse.ok(data);
    }

    // ================= 도우미 =================
    private User currentUser(HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
    }

    // 진행 중인 내 글을 모두 마감
    private void closeActivePosts(Long userId) {
        for (Post p : postRepository.findAll()) {
            if (userId.equals(p.getAuthorId()) && !KEEP_STATUSES.contains(p.getStatus())) {
                p.setStatus("CLOSED");
            }
        }
    }
}