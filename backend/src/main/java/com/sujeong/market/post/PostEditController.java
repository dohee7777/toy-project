package com.sujeong.market.post;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sujeong.market.ai.AiService;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/posts")
public class PostEditController {

    private static final String IMAGE_PREFIX = "https://res.cloudinary.com/o7vmjg6n/";
    private static final List<String> CATEGORIES =
            List.of("BOOK", "CLOTHES", "ELECTRONICS", "LIVING", "ONLINE", "ETC");
    private static final List<String> BOOK_CONDITIONS =
            List.of("NO_UNDERLINE", "NO_NOTES", "CLEAN_COVER", "NO_NAME", "NO_DAMAGE");

    private final PostRepository postRepository;
    private final PostLikeRepository likeRepository;
    private final AiService aiService;
    private final ApplicationEventPublisher events;

    public PostEditController(PostRepository postRepository, PostLikeRepository likeRepository,
                              AiService aiService, ApplicationEventPublisher events) {
        this.postRepository = postRepository;
        this.likeRepository = likeRepository;
        this.aiService = aiService;
        this.events = events;
    }

    // 바뀐 필드만 보냄. 안 보낸(null) 필드는 그대로 둠. direction·methods는 수정 불가.
    public record UpdateRequest(String title, String description, String category,
                                List<String> tags, List<String> imageUrls, String campus,
                                Boolean isOnline, Integer placeId,
                                PostController.Condition condition,
                                PostController.Sell sell, PostController.Exchange exchange,
                                PostController.Buy buy, PostController.Rent rent,
                                LocalDate neededDate, LocalDate deadline, Boolean removeDeadline) {}

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }

    // ================= 글 수정 =================
    @PatchMapping("/{id}")
    @Transactional
    public ApiResponse<Map<String, Object>> update(@PathVariable Long id,
                                                   @RequestBody UpdateRequest req,
                                                   HttpServletRequest request) {
        Post post = findOwned(id, request);
        if ("CLOSED".equals(post.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "마감된 글은 수정할 수 없어요.");
        }
        boolean offer = "OFFER".equals(post.getDirection());

        // ---- 공통 필드 검증 (보낸 것만) ----
        String title = null;
        if (req.title() != null) {
            title = req.title().trim();
            if (title.isEmpty() || title.length() > 255) throw bad("제목은 1~255자로 입력해 주세요.");
        }
        String description = null;
        if (req.description() != null) {
            if (req.description().length() > 5000) throw bad("설명은 5000자까지 가능해요.");
            description = req.description();
        }
        String category = null;
        if (req.category() != null) {
            if (!CATEGORIES.contains(req.category())) throw bad("카테고리가 올바르지 않아요.");
            category = req.category();
        }
        List<String> tags = req.tags() != null ? cleanTags(req.tags(), "태그") : null;

        List<String> images = null;
        if (req.imageUrls() != null) {
            images = req.imageUrls();
            if (images.size() > 5 || (offer && images.isEmpty())) {
                throw bad(offer ? "사진은 1~5장이어야 해요." : "사진은 최대 5장까지 가능해요.");
            }
            for (String url : images) {
                if (url == null || !url.startsWith(IMAGE_PREFIX) || url.contains("|")) {
                    throw bad("이미지 주소가 올바르지 않아요.");
                }
            }
        }
        String campus = null;
        if (req.campus() != null) {
            if (!"SUJEONG".equals(req.campus()) && !"UNJEONG".equals(req.campus())) throw bad("campus가 올바르지 않아요.");
            campus = req.campus();
        }

        // 온라인 / 장소
        boolean finalOnline = req.isOnline() != null ? req.isOnline() : post.isOnline();
        Integer finalPlace = req.placeId() != null ? req.placeId() : post.getPlaceId();
        if (finalOnline && req.placeId() != null) throw bad("온라인 거래는 placeId를 보내지 않아요.");
        if (finalOnline) finalPlace = null;

        // 물건 상태 / 책 상태
        String finalCategory = category != null ? category : post.getCategory();
        String note = post.getConditionNote();
        List<String> book = post.getConditionBook();
        if (req.condition() != null) {
            if (req.condition().note() != null) {
                if (req.condition().note().length() > 500) throw bad("물건 상태 설명은 500자까지 가능해요.");
                note = req.condition().note();
            }
            if (req.condition().book() != null) {
                for (String b : req.condition().book()) {
                    if (!BOOK_CONDITIONS.contains(b)) throw bad("책 상태 값이 올바르지 않아요.");
                }
                book = req.condition().book();
            }
        }
        if (!"BOOK".equals(finalCategory)) {
            if (req.condition() != null && req.condition().book() != null && !req.condition().book().isEmpty()) {
                throw bad("책 상태는 교재·도서 카테고리에서만 쓸 수 있어요.");
            }
            book = new ArrayList<>();
        }

        // ---- 이 글의 방식에 해당하는 값 검증 ----
        List<String> m = post.getMethods();
        boolean hasSell = m.contains("SELL");
        boolean hasExchange = m.contains("EXCHANGE");
        boolean hasRent = m.contains("RENT");
        boolean hasBuy = m.contains("BUY");
        if (req.sell() != null && !hasSell) throw bad("판매 글이 아니에요.");
        if (req.exchange() != null && !hasExchange) throw bad("교환 글이 아니에요.");
        if (req.buy() != null && !hasBuy) throw bad("구매 희망 글이 아니에요.");
        if (req.rent() != null && !hasRent) throw bad("대여 글이 아니에요.");

        Integer newPrice = post.getPrice();
        Integer newOriginal = post.getOriginalPrice();
        Integer newRentDesired = post.getRentDesiredPrice();
        List<String> newWanted = post.getWantedTags();

        if (req.sell() != null) {
            if (req.sell().price() != null) {
                if (req.sell().price() < 0) throw bad("판매 가격이 올바르지 않아요.");
                newPrice = req.sell().price();
            }
            if (req.sell().originalPrice() != null) {
                if (req.sell().originalPrice() < 0) throw bad("원가가 올바르지 않아요.");
                newOriginal = req.sell().originalPrice();
            }
        }
        if (req.exchange() != null && req.exchange().wantedTags() != null) {
            newWanted = cleanTags(req.exchange().wantedTags(), "교환 희망 물품");
        }
        if (req.buy() != null && req.buy().desiredPrice() != null) {
            if (req.buy().desiredPrice() < 0) throw bad("희망 가격이 올바르지 않아요.");
            newPrice = req.buy().desiredPrice();
        }

        Integer minD = post.getRentMinDuration();
        Integer maxD = post.getRentMaxDuration();
        String unit = post.getRentDurationUnit();
        if (req.rent() != null) {
            PostController.Rent r = req.rent();
            Integer rentPrice = offer ? r.price() : r.desiredPrice();
            if (rentPrice != null) {
                if (rentPrice < 0) throw bad("대여료가 올바르지 않아요.");
                if (offer) {
                    newPrice = rentPrice;
                } else {
                    newRentDesired = rentPrice;           // 구해요: 희망 대여료는 따로 저장
                    if (!hasBuy) newPrice = rentPrice;    // 대여만 있는 글은 대표 가격도 같이
                }
            }
            if (r.minDuration() != null) minD = r.minDuration();
            if (r.maxDuration() != null) maxD = r.maxDuration();
            if (r.durationUnit() != null) unit = r.durationUnit();
            checkDuration(minD, maxD, unit, offer);
            if (!offer) checkPeriodAllOrNone(minD, maxD, unit);
        }

        if (req.neededDate() != null && offer) throw bad("필요한 날짜는 구해요 글에만 쓸 수 있어요.");
        PostController.checkDeadline(req.deadline(), offer);

        // ---- 적용: 공통 필드는 연결된 글에도 같이 ----
        Post linked = post.getLinkedPostId() != null
                ? postRepository.findById(post.getLinkedPostId()).orElse(null) : null;
        List<Post> group = new ArrayList<>();
        group.add(post);
        if (linked != null) group.add(linked);

        for (Post p : group) {
            if (title != null) p.setTitle(title);
            if (description != null) p.setDescription(description);
            if (category != null) p.setCategory(category);
            if (tags != null) p.setTags(new ArrayList<>(tags));
            if (images != null) p.setImageUrls(new ArrayList<>(images));
            if (campus != null) p.setCampus(campus);
            p.setOnline(finalOnline);
            p.setPlaceId(finalPlace);
            p.setConditionNote(note);
            p.setConditionBook(new ArrayList<>(book));
            // ⭐ 처분 기한: 보낸 날짜로 바꿈, removeDeadline=true면 지움 (연결된 글도 같이)
            if (Boolean.TRUE.equals(req.removeDeadline())) p.setDeadline(null);
            else if (req.deadline() != null) p.setDeadline(req.deadline());
        }

        // 이 글에만 해당하는 값
        post.setPrice(newPrice);
        post.setOriginalPrice(newOriginal);
        post.setRentDesiredPrice(newRentDesired);
        post.setWantedTags(new ArrayList<>(newWanted));
        post.setRentMinDuration(minD);
        post.setRentMaxDuration(maxD);
        post.setRentDurationUnit(unit);
        if (req.neededDate() != null) post.setNeededDate(req.neededDate());
        // 내용이 바뀌었으니 벡터는 지우고 다음에 다시 만듦
        aiService.clearVectors(group.stream().map(Post::getId).toList());
        // 수정이 끝나면 매칭 알림을 다시 계산 (이미 보낸 알림은 다시 안 보냄)
        events.publishEvent(new PostSavedEvent(group.stream().map(Post::getId).toList()));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("postId", post.getId());
        return ApiResponse.ok(data);
    }

    // ================= 글 삭제 =================
    @DeleteMapping("/{id}")
    @Transactional
    public ApiResponse<Map<String, Object>> delete(@PathVariable Long id,
                                                   HttpServletRequest request) {
        Post post = findOwned(id, request);

        // 연결된 글은 남기고, 연결만 끊기
        if (post.getLinkedPostId() != null) {
            postRepository.findById(post.getLinkedPostId())
                    .ifPresent(other -> other.setLinkedPostId(null));
        }
        likeRepository.deleteByPostId(post.getId());   // 이 글의 찜 기록도 같이 삭제
        aiService.clearVectors(List.of(post.getId()));    // 이 글의 벡터도 삭제
        postRepository.delete(post);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("deleted", true);
        return ApiResponse.ok(data);
    }

    // ================= 공통 도우미 =================
    private Post findOwned(Long id, HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        Post post = postRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));
        if (!post.getAuthorId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "내 글만 수정·삭제할 수 있어요.");
        }
        return post;
    }

    private static List<String> cleanTags(List<String> raw, String label) {
        List<String> out = new ArrayList<>();
        for (String t : raw) {
            if (t == null) throw bad(label + " 형식이 올바르지 않아요.");
            String s = t.trim();
            if (s.startsWith("#")) s = s.substring(1).trim();
            if (s.isEmpty() || s.length() > 20 || s.contains("|")) {
                throw bad(label + " 형식이 올바르지 않아요.");
            }
            if (!out.contains(s)) out.add(s);
        }
        if (out.size() > 10) throw bad(label + "은(는) 최대 10개까지예요.");
        return out;
    }

    private static void checkDuration(Integer min, Integer max, String unit, boolean required) {
        if (required && (min == null || max == null || unit == null)) {
            throw bad("대여 기간을 입력해 주세요.");
        }
        if (unit != null && !List.of("DAY", "HOUR").contains(unit)) {
            throw bad("대여 기간 단위가 올바르지 않아요.");
        }
        if (min != null && min < 1) throw bad("대여 기간이 올바르지 않아요.");
        if (max != null && max < 1) throw bad("대여 기간이 올바르지 않아요.");
        if (min != null && max != null && min > max) throw bad("최소 기간이 최대 기간보다 길 수 없어요.");
    }

    // 구해요 대여 기간: 최소·최대·단위를 모두 보내거나 모두 안 보냄
    private static void checkPeriodAllOrNone(Integer min, Integer max, String unit) {
        int count = (min != null ? 1 : 0) + (max != null ? 1 : 0) + (unit != null ? 1 : 0);
        if (count != 0 && count != 3) {
            throw bad("대여 기간은 최소·최대·단위를 모두 보내거나 모두 보내지 않아요.");
        }
    }
}