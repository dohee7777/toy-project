package com.sujeong.market.report;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

// 신고하기, 내 신고 결과 (명세 9번 ⭐, 피그마 RP-01·RP-02)
// 서로 다른 3명에게 신고되면 자동 7일 이용 정지 (해제는 DB에서)
@Service
public class ReportService {

    // 사유 코드 → 화면 문구 (피그마 RP-01 1/2 순서)
    public static final Map<String, String> REASONS = new LinkedHashMap<>();

    static {
        REASONS.put("SCAM", "사기가 의심돼요");
        REASONS.put("NO_SHOW", "약속을 지키지 않았어요");
        REASONS.put("PROHIBITED", "금지 품목을 팔아요");
        REASONS.put("ACCOUNT_TRADE", "계정을 넘겨받은 것 같아요");
        REASONS.put("ETC", "기타");
    }

    private static final String IMAGE_PREFIX = "https://res.cloudinary.com/o7vmjg6n/";
    private static final int MAX_DESCRIPTION = 1000;
    private static final int MAX_SCREENSHOTS = 5;
    private static final int SUSPEND_REPORTERS = 3;
    private static final int SUSPEND_DAYS = 7;
    private static final List<String> OPEN_STATUSES = List.of("RECEIVED", "REVIEWING");

    private final ReportRepository reportRepository;
    private final UserRepository userRepository;
    private final PostRepository postRepository;

    public ReportService(ReportRepository reportRepository, UserRepository userRepository,
                         PostRepository postRepository) {
        this.reportRepository = reportRepository;
        this.userRepository = userRepository;
        this.postRepository = postRepository;
    }

    // ================= 신고하기 =================
    @Transactional
    public Map<String, Object> report(Long userId, String targetType, Long targetId, List<String> reasons,
                                      String description, List<String> screenshotUrls) {
        if (!"POST".equals(targetType) && !"USER".equals(targetType)) throw bad("targetType은 POST 또는 USER예요.");
        if (targetId == null) throw bad("targetId가 필요해요.");

        // 신고당한 사람: 사용자 신고면 그 사람, 글 신고면 글 작성자
        Long targetUserId;
        if ("POST".equals(targetType)) {
            Post post = postRepository.findById(targetId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));
            targetUserId = post.getAuthorId();
        } else {
            if (!userRepository.existsById(targetId)) {
                throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "사용자를 찾을 수 없어요.");
            }
            targetUserId = targetId;
        }
        if (targetUserId.equals(userId)) throw bad("나를 신고할 수는 없어요.");

        List<String> codes = new ArrayList<>();
        if (reasons == null || reasons.isEmpty()) throw bad("신고 사유를 하나 이상 골라 주세요.");
        for (String r : reasons) {
            if (r == null || !REASONS.containsKey(r)) throw bad("신고 사유가 올바르지 않아요.");
            if (!codes.contains(r)) codes.add(r);
        }
        String text = description == null || description.isBlank() ? null : description.trim();
        if (text != null && text.length() > MAX_DESCRIPTION) throw bad("설명은 1000자까지 쓸 수 있어요.");

        List<String> shots = new ArrayList<>();
        if (screenshotUrls != null) {
            if (screenshotUrls.size() > MAX_SCREENSHOTS) throw bad("캡처는 5장까지 첨부할 수 있어요.");
            for (String url : screenshotUrls) {
                if (url == null || !url.startsWith(IMAGE_PREFIX) || url.contains("|") || url.length() > 500) {
                    throw bad("이미지 주소가 올바르지 않아요.");
                }
                shots.add(url);
            }
        }

        // 같은 대상을 처리 중(접수·확인 중)인데 또 신고하면 막음
        if (reportRepository.existsByReporterIdAndTargetTypeAndTargetIdAndStatusIn(
                userId, targetType, targetId, OPEN_STATUSES)) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_EXISTS", "이미 신고했어요. 확인 중이에요.");
        }

        Report report = reportRepository.save(new Report(userId, targetType, targetId, targetUserId, codes, text, shots));
        suspendIfNeeded(targetUserId);
        return Map.of("reportId", report.getId());
    }

    // 서로 다른 3명에게 신고되면 7일 정지. 이전 정지 이후에 들어온 신고만 셈, 위반 없음으로 끝난 신고는 제외
    private void suspendIfNeeded(Long targetUserId) {
        User target = userRepository.findById(targetUserId).orElse(null);
        if (target == null) return;
        String s = target.getVerifyStatus();
        if ("SUSPENDED".equals(s) || "WITHDRAWN".equals(s)) return;

        LocalDateTime since = target.getSuspendedAt();
        Set<Long> reporters = new HashSet<>();
        Map<String, Integer> reasonCounts = new HashMap<>();
        for (Report r : reportRepository.findByTargetUserId(targetUserId)) {
            if ("NO_VIOLATION".equals(r.getStatus())) continue;
            if (since != null && !r.getCreatedAt().isAfter(since)) continue;
            reporters.add(r.getReporterId());
            for (String reason : r.getReasons()) reasonCounts.merge(reason, 1, Integer::sum);
        }
        if (reporters.size() < SUSPEND_REPORTERS) return;

        // 정지 사유: 가장 많이 나온 신고 사유
        String top = reasonCounts.entrySet().stream()
                .max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse("ETC");
        target.suspend("신고 누적 (" + REASONS.get(top) + ")", LocalDateTime.now().plusDays(SUSPEND_DAYS));
    }

    // ================= 내 신고 결과 =================
    @Transactional(readOnly = true)
    public Map<String, Object> mine(Long userId, String cursor, int size) {
        if (size < 1) size = 1;
        if (size > 50) size = 50;
        int offset = parseCursor(cursor);

        List<Report> all = reportRepository.findByReporterIdOrderByIdDesc(userId);
        int total = all.size();
        int from = Math.min(offset, total);
        int to = Math.min(offset + size, total);
        List<Report> page = all.subList(from, to);

        Set<Long> userIds = new HashSet<>();
        Set<Long> postIds = new HashSet<>();
        for (Report r : page) {
            userIds.add(r.getTargetUserId());
            if ("POST".equals(r.getTargetType())) postIds.add(r.getTargetId());
        }
        Map<Long, User> users = new HashMap<>();
        for (User u : userRepository.findAllById(userIds)) users.put(u.getId(), u);
        Map<Long, Post> posts = new HashMap<>();
        for (Post p : postRepository.findAllById(postIds)) posts.put(p.getId(), p);

        List<Map<String, Object>> items = new ArrayList<>();
        for (Report r : page) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", r.getId());
            item.put("status", r.getStatus());
            item.put("reasons", r.getReasons());
            List<String> labels = new ArrayList<>();
            for (String code : r.getReasons()) labels.add(REASONS.getOrDefault(code, code));
            item.put("reasonLabels", labels);

            // 신고한 대상: 사용자 닉네임, 글 신고면 글 제목도
            Map<String, Object> target = new LinkedHashMap<>();
            target.put("type", r.getTargetType());
            target.put("id", r.getTargetId());
            User u = users.get(r.getTargetUserId());
            target.put("userId", r.getTargetUserId());
            target.put("nickname", u == null ? null : u.getNickname());
            Post p = posts.get(r.getTargetId());
            target.put("postTitle", "POST".equals(r.getTargetType()) && p != null ? p.getTitle() : null);
            item.put("target", target);

            item.put("reportedAt", PostCardMapper.iso(r.getCreatedAt()));
            item.put("resolvedAt", PostCardMapper.iso(r.getResolvedAt()));
            items.add(item);
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", items);
        data.put("nextCursor", to < total ? String.valueOf(to) : null);
        return data;
    }

    // 신고 화면의 사유 선택지
    public static List<Map<String, Object>> reasonList() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, String> e : REASONS.entrySet()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("code", e.getKey());
            m.put("label", e.getValue());
            out.add(m);
        }
        return out;
    }

    private static int parseCursor(String cursor) {
        if (cursor == null || cursor.isBlank()) return 0;
        try {
            int offset = Integer.parseInt(cursor);
            if (offset < 0) throw bad("cursor가 올바르지 않아요.");
            return offset;
        } catch (NumberFormatException e) {
            throw bad("cursor가 올바르지 않아요.");
        }
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}
