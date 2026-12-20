package com.sujeong.market.ai;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.post.Post;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

@Service
public class AiService {

    private static final Logger log = LoggerFactory.getLogger(AiService.class);

    private static final List<String> CATEGORIES =
            List.of("BOOK", "CLOTHES", "ELECTRONICS", "LIVING", "ONLINE", "ETC");

    // 금지 품목 종류 → 앱에 보여줄 이름 (명세의 item)
    private static final Map<String, String> PROHIBITED_NAMES = Map.of(
            "CONTACT_LENS", "콘택트렌즈",
            "SCALPED_TICKET", "암표",
            "COUNTERFEIT", "위조 상품",
            "MEDICINE_MEDICAL", "의약품·의료기기",
            "COSMETIC_PORTION", "화장품 소분",
            "ONLINE_BANNED", "인터넷 거래 금지 품목",
            "MONEY_LENDING", "급전·소액 융통");

    private final AiClient aiClient;
    private final PostCheckRepository checkRepository;
    private final PostVectorRepository vectorRepository;

    public AiService(AiClient aiClient, PostCheckRepository checkRepository,
                     PostVectorRepository vectorRepository) {
        this.aiClient = aiClient;
        this.checkRepository = checkRepository;
        this.vectorRepository = vectorRepository;
    }

    // ================= 추천 + 금지 품목 (ai-suggest) =================
    // AI 실패 시 ApiException(AI_TIMEOUT / AI_ERROR)을 그대로 던짐 → 앱은 직접 입력으로
    @Transactional
    public Map<String, Object> suggest(Long userId, String title, String description) {
        PostCheck check = analyze(userId, title, description);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("checkId", check.getId());
        data.put("category", check.getCategory());
        data.put("tags", check.getTags());
        data.put("prohibited", prohibitedMap(check));
        return data;
    }

    // ================= 글 등록 직전 금지 품목 검사 =================
    // checkId의 제목·설명이 같으면 그 결과를 쓰고, 아니면 AI를 다시 부름.
    // AI가 실패하면 등록을 허용하고 로그만 남김(명세).
    // ⭐ ignore=true면 금지로 나와도 막지 않고 true를 돌려줌 (글에 "AI 경고 무시" 표시용)
    public boolean checkBeforeCreate(Long userId, String checkId, String title, String description, boolean ignore) {
        PostCheck check = null;
        if (checkId != null) {
            check = checkRepository.findById(checkId)
                    .filter(c -> c.getUserId().equals(userId)
                            && c.getTitle().equals(title)
                            && Objects.equals(nz(c.getDescription()), nz(description)))
                    .orElse(null);
        }
        if (check == null) {
            try {
                check = analyze(userId, title, description);
            } catch (ApiException e) {
                log.warn("금지 품목 검사 실패, 등록 허용: userId={} code={}", userId, e.getCode());
                return false;
            }
        }
        if (check.isProhibited() && ignore) {
            log.info("AI 경고 무시하고 등록: userId={} type={}", userId, check.getProhibitedType());
            return true;
        }
        if (check.isProhibited()) {
            Map<String, Object> extra = new LinkedHashMap<>();
            extra.put("prohibited", prohibitedMap(check));
            String message = check.getReason() != null ? check.getReason() : "거래가 금지된 품목이에요.";
            throw new ApiException(HttpStatus.BAD_REQUEST, "PROHIBITED_ITEM", message, extra);
        }
        return false;
    }

    // ================= 글 벡터 =================
    // 저장된 벡터가 없으면 AI로 만들어 저장. 실패하면 null (매칭에서 빠짐, 다음에 다시 시도)
    @Transactional
    public List<Double> vectorOf(Post post) {
        Optional<PostVector> saved = vectorRepository.findById(post.getId());
        if (saved.isPresent()) return saved.get().toList();
        try {
            List<Double> v = aiClient.embed(post.getId(), post.getTitle(), post.getDescription(), post.getTags());
            vectorRepository.save(new PostVector(post.getId(), v));
            return v;
        } catch (ApiException e) {
            log.warn("글 벡터 생성 실패: postId={} code={}", post.getId(), e.getCode());
            return null;
        }
    }

    // 글 수정·삭제 시 벡터를 지움 → 다음에 필요할 때 다시 만듦
    @Transactional
    public void clearVectors(Collection<Long> postIds) {
        vectorRepository.deleteAll(vectorRepository.findAllById(postIds));
    }

    // ================= 도우미 =================
    private PostCheck analyze(Long userId, String title, String description) {
        Map<String, Object> r = aiClient.postAnalyze(title, description);

        String category = r.get("category") instanceof String s && CATEGORIES.contains(s) ? s : "ETC";
        List<String> tags = cleanTags(r.get("tags"));
        boolean prohibited = Boolean.TRUE.equals(r.get("prohibited"));
        String type = prohibited && r.get("prohibitedType") instanceof String s ? s : null;
        String reason = prohibited && r.get("reason") instanceof String s ? s : null;
        if (reason != null && reason.length() > 500) reason = reason.substring(0, 500);

        return checkRepository.save(new PostCheck(userId, title, description, category, tags,
                prohibited, type, reason));
    }

    private static Map<String, Object> prohibitedMap(PostCheck c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("isProhibited", c.isProhibited());
        m.put("item", c.isProhibited() ? PROHIBITED_NAMES.getOrDefault(c.getProhibitedType(), "금지 품목") : null);
        m.put("type", c.getProhibitedType());
        m.put("reason", c.getReason());
        return m;
    }

    // 태그: # 없이, 20자 이내, 중복 없이 최대 5개
    private static List<String> cleanTags(Object raw) {
        List<String> out = new ArrayList<>();
        if (!(raw instanceof List<?> list)) return out;
        for (Object o : list) {
            if (!(o instanceof String s)) continue;
            String t = s.trim();
            while (t.startsWith("#")) t = t.substring(1).trim();
            t = t.replace("|", "");
            if (t.length() > 20) t = t.substring(0, 20);
            if (!t.isEmpty() && !out.contains(t)) out.add(t);
            if (out.size() == 5) break;
        }
        return out;
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }
}