package com.sujeong.market.block;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// ⭐ 차단 (명세 9번, MY-05 차단 목록)
// 차단하면: 내 글 목록·검색·홈에서 그 사람 글이 안 보이고, 서로 새 채팅·메시지·교환 제안이 막힘
@RestController
public class BlockController {

    private final BlockRepository blockRepository;
    private final UserRepository userRepository;

    public BlockController(BlockRepository blockRepository, UserRepository userRepository) {
        this.blockRepository = blockRepository;
        this.userRepository = userRepository;
    }

    public record BlockRequest(Long userId) {}

    @PostMapping("/api/blocks")
    @Transactional
    public ApiResponse<Map<String, Object>> block(@RequestBody BlockRequest req, HttpServletRequest request) {
        Long me = userId(request);
        if (req == null || req.userId() == null) throw bad("userId가 필요해요.");
        if (req.userId().equals(me)) throw bad("나를 차단할 수는 없어요.");
        if (!userRepository.existsById(req.userId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "사용자를 찾을 수 없어요.");
        }
        if (blockRepository.existsByBlockerIdAndBlockedId(me, req.userId())) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_EXISTS", "이미 차단한 사용자예요.");
        }
        blockRepository.save(new Block(me, req.userId()));
        return ApiResponse.ok(Map.of("blocked", true));
    }

    @DeleteMapping("/api/blocks/{userId}")
    @Transactional
    public ApiResponse<Map<String, Object>> unblock(@PathVariable Long userId, HttpServletRequest request) {
        Block b = blockRepository.findByBlockerIdAndBlockedId(userId(request), userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "차단한 사용자가 아니에요."));
        blockRepository.delete(b);
        return ApiResponse.ok(Map.of("blocked", false));
    }

    // {items:[{userId, nickname, profileImageUrl, departmentBadge, blockedAt}], total}
    @GetMapping("/api/blocks")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> list(HttpServletRequest request) {
        List<Block> blocks = blockRepository.findByBlockerIdOrderByIdDesc(userId(request));
        Map<Long, User> users = new HashMap<>();
        for (User u : userRepository.findAllById(blocks.stream().map(Block::getBlockedId).toList())) {
            users.put(u.getId(), u);
        }
        List<Map<String, Object>> items = new ArrayList<>();
        for (Block b : blocks) {
            User u = users.get(b.getBlockedId());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("userId", b.getBlockedId());
            item.put("nickname", u == null ? null : u.getNickname());
            item.put("profileImageUrl", u == null ? null : u.getProfileImageUrl());
            item.put("departmentBadge", u == null ? null : firstDept(u));
            item.put("blockedAt", PostCardMapper.iso(b.getCreatedAt()));
            items.add(item);
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", items);
        data.put("total", items.size());
        return ApiResponse.ok(data);
    }

    private static String firstDept(User u) {
        String d = u.getDepartments();
        if (d == null || d.isBlank()) return null;
        return com.sujeong.market.meta.MetaController.departmentName(d.split(",")[0]);
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute(AuthInterceptor.USER_ID);
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}
