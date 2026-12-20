package com.sujeong.market.post;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.meta.MetaController;
import com.sujeong.market.review.Review;
import com.sujeong.market.review.ReviewPoints;
import com.sujeong.market.review.ReviewRepository;
import com.sujeong.market.trade.Transaction;
import com.sujeong.market.trade.TransactionRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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
public class PostController {

    private static final String IMAGE_PREFIX = "https://res.cloudinary.com/o7vmjg6n/";
    private static final List<String> CATEGORIES =
            List.of("BOOK", "CLOTHES", "ELECTRONICS", "LIVING", "ONLINE", "ETC");
    private static final List<String> BOOK_CONDITIONS =
            List.of("NO_UNDERLINE", "NO_NOTES", "CLEAN_COVER", "NO_NAME", "NO_DAMAGE");

    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final BumpService bumpService;
    private final PostLikeRepository likeRepository;
    private final AiService aiService;
    private final TransactionRepository transactionRepository;
    private final ReviewRepository reviewRepository;
    private final ApplicationEventPublisher events;

    public PostController(PostRepository postRepository, UserRepository userRepository,
                          BumpService bumpService, PostLikeRepository likeRepository,
                          AiService aiService, TransactionRepository transactionRepository,
                          ReviewRepository reviewRepository, ApplicationEventPublisher events) {
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.bumpService = bumpService;
        this.likeRepository = likeRepository;
        this.aiService = aiService;
        this.transactionRepository = transactionRepository;
        this.reviewRepository = reviewRepository;
        this.events = events;
    }

    // ---- 요청 모양 (명세 "글 등록 요청") ----
    public record Condition(String note, List<String> book) {}
    public record Sell(Integer price, Integer originalPrice) {}
    public record Exchange(List<String> wantedTags) {}
    public record Buy(Integer desiredPrice) {}
    public record Rent(Integer price, Integer desiredPrice, Integer minDuration,
                       Integer maxDuration, String durationUnit) {}
    public record CreateRequest(String direction, List<String> methods, String title,
                                String description, String category, List<String> tags,
                                List<String> imageUrls, String campus, Boolean isOnline,
                                Integer placeId, Condition condition, String checkId,
                                Sell sell, Exchange exchange, Buy buy, Rent rent,
                                LocalDate neededDate, LocalDate deadline, Boolean ignoreProhibited) {}

    // ⭐ 처분 기한: 내놓아요 글만, 오늘부터 1년 안
    static void checkDeadline(LocalDate deadline, boolean offer) {
        if (deadline == null) return;
        if (!offer) throw bad("처분 기한은 내놓아요 글에만 쓸 수 있어요.");
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        if (deadline.isBefore(today) || deadline.isAfter(today.plusYears(1))) {
            throw bad("처분 기한은 오늘부터 1년 안으로 골라 주세요.");
        }
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }

    // ================= 글 등록 =================
    @PostMapping
    @Transactional
    public ApiResponse<Map<String, Object>> create(@RequestBody CreateRequest req,
                                                   HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));

        // 글쓰기가 막힌 계정
        String vs = String.valueOf(user.getVerifyStatus());
        if ("SUSPENDED".equals(vs)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "이용이 정지된 계정이에요.");
        }
        if ("GRADUATED".equals(vs)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_GRADUATED", "졸업한 계정은 글을 쓸 수 없어요.");
        }
        if ("UNVERIFIED".equals(vs)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "REVERIFY_REQUIRED", "재인증 후 글을 쓸 수 있어요.");
        }

        // ---- 공통 검증 ----
        boolean offer = "OFFER".equals(req.direction());
        if (!offer && !"REQUEST".equals(req.direction())) throw bad("direction이 올바르지 않아요.");

        List<String> methods = req.methods() == null ? List.of() : req.methods().stream().distinct().toList();
        List<String> allowed = offer ? List.of("SELL", "RENT", "EXCHANGE") : List.of("BUY", "RENT");
        if (methods.isEmpty() || !allowed.containsAll(methods)) throw bad("methods가 올바르지 않아요.");

        String title = req.title() == null ? "" : req.title().trim();
        if (title.isEmpty() || title.length() > 255) throw bad("제목은 1~255자로 입력해 주세요.");

        String description = req.description() == null ? "" : req.description();
        if (description.length() > 5000) throw bad("설명은 5000자까지 가능해요.");

        if (req.category() == null || !CATEGORIES.contains(req.category())) throw bad("카테고리가 올바르지 않아요.");

        List<String> tags = cleanTags(req.tags(), "태그");

        List<String> images = req.imageUrls() == null ? new ArrayList<>() : req.imageUrls();
        if (images.size() > 5 || (offer && images.isEmpty())) {
            throw bad(offer ? "사진은 1~5장이어야 해요." : "사진은 최대 5장까지 가능해요.");
        }
        for (String url : images) {
            if (url == null || !url.startsWith(IMAGE_PREFIX) || url.contains("|")) {
                throw bad("이미지 주소가 올바르지 않아요.");
            }
        }

        if (!"SUJEONG".equals(req.campus()) && !"UNJEONG".equals(req.campus())) throw bad("campus가 올바르지 않아요.");

        boolean online = Boolean.TRUE.equals(req.isOnline());
        if (online && req.placeId() != null) throw bad("온라인 거래는 placeId를 보내지 않아요.");

        String note = req.condition() == null ? null : req.condition().note();
        if (note != null && note.length() > 500) throw bad("물건 상태 설명은 500자까지 가능해요.");
        List<String> book = (req.condition() == null || req.condition().book() == null)
                ? new ArrayList<>() : req.condition().book();
        for (String b : book) {
            if (!BOOK_CONDITIONS.contains(b)) throw bad("책 상태 값이 올바르지 않아요.");
        }
        if (!"BOOK".equals(req.category()) && !book.isEmpty()) {
            throw bad("책 상태는 교재·도서 카테고리에서만 쓸 수 있어요.");
        }

        // 금지 품목 검사 (금지면 PROHIBITED_ITEM, AI 실패면 그냥 등록)
        // ⭐ ignoreProhibited:true면 금지로 나와도 등록하고 글에 "AI 경고 무시" 표시
        boolean warningIgnored = aiService.checkBeforeCreate(userId, req.checkId(), title, description,
                Boolean.TRUE.equals(req.ignoreProhibited()));

        checkDeadline(req.deadline(), offer);

        // ---- 방식별 검증 + 저장 ----
        Long postId;
        Long linkedPostId = null;

        if (offer) {
            boolean hasSell = methods.contains("SELL");
            boolean hasExchange = methods.contains("EXCHANGE");
            boolean hasRent = methods.contains("RENT");

            if (hasSell) {
                Sell sell = req.sell();
                if (sell == null || sell.price() == null || sell.price() < 0) throw bad("판매 가격을 입력해 주세요.");
                if (sell.originalPrice() != null && sell.originalPrice() < 0) throw bad("원가가 올바르지 않아요.");
            }
            List<String> wanted = new ArrayList<>();
            if (hasExchange && req.exchange() != null) {
                wanted = cleanTags(req.exchange().wantedTags(), "교환 희망 물품");
            }
            if (hasRent) {
                Rent rent = req.rent();
                if (rent == null || rent.price() == null || rent.price() < 0) throw bad("대여료를 입력해 주세요.");
                checkDuration(rent, true);
            }

            Post main = null;
            Post rentPost = null;

            if (hasSell || hasExchange) {
                main = base(userId, "OFFER", title, description, req.category(), tags, images,
                        req.campus(), online, req.placeId(), note, book);
                List<String> mainMethods = new ArrayList<>();
                if (hasSell) mainMethods.add("SELL");
                if (hasExchange) mainMethods.add("EXCHANGE");
                main.setMethods(mainMethods);
                main.setStatus("ON_SALE");
                if (hasSell) {
                    main.setPrice(req.sell().price());
                    main.setOriginalPrice(req.sell().originalPrice());
                }
                main.setWantedTags(wanted);
                main.setDeadline(req.deadline());
                postRepository.save(main);
            }
            if (hasRent) {
                Rent rent = req.rent();
                rentPost = base(userId, "OFFER", title, description, req.category(), tags, images,
                        req.campus(), online, req.placeId(), note, book);
                rentPost.setMethods(List.of("RENT"));
                rentPost.setStatus("AVAILABLE");
                rentPost.setPrice(rent.price());
                rentPost.setRentMinDuration(rent.minDuration());
                rentPost.setRentMaxDuration(rent.maxDuration());
                rentPost.setRentDurationUnit(rent.durationUnit());
                rentPost.setWantedTags(new ArrayList<>());
                rentPost.setDeadline(req.deadline());
                postRepository.save(rentPost);
            }
            if (main != null && rentPost != null) {
                main.setLinkedPostId(rentPost.getId());
                rentPost.setLinkedPostId(main.getId());
                linkedPostId = rentPost.getId();
            }
            postId = main != null ? main.getId() : rentPost.getId();

        } else {
            boolean hasBuy = methods.contains("BUY");
            boolean hasRent = methods.contains("RENT");

            Integer price = null;
            Integer rentDesired = null;
            if (hasBuy && req.buy() != null && req.buy().desiredPrice() != null) {
                if (req.buy().desiredPrice() < 0) throw bad("희망 가격이 올바르지 않아요.");
                price = req.buy().desiredPrice();
            }
            Rent rent = hasRent ? req.rent() : null;
            if (rent != null) {
                if (rent.desiredPrice() != null && rent.desiredPrice() < 0) throw bad("희망 대여료가 올바르지 않아요.");
                checkDuration(rent, false);
                checkPeriodAllOrNone(rent.minDuration(), rent.maxDuration(), rent.durationUnit());
                rentDesired = rent.desiredPrice();
                if (price == null) price = rentDesired;   // 목록 카드에 보여줄 대표 가격
            }

            Post p = base(userId, "REQUEST", title, description, req.category(), tags, images,
                    req.campus(), online, req.placeId(), note, book);
            p.setMethods(new ArrayList<>(methods));
            p.setStatus("OPEN");
            p.setPrice(price);
            p.setRentDesiredPrice(rentDesired);
            p.setNeededDate(req.neededDate());
            p.setWantedTags(new ArrayList<>());
            if (rent != null) {
                p.setRentMinDuration(rent.minDuration());
                p.setRentMaxDuration(rent.maxDuration());
                p.setRentDurationUnit(rent.durationUnit());
            }
            postRepository.save(p);
            postId = p.getId();
        }

        // 저장이 끝나면 매칭 알림을 따로 계산 (ai.MatchService)
        List<Long> savedIds = new ArrayList<>();
        savedIds.add(postId);
        if (linkedPostId != null) savedIds.add(linkedPostId);
        if (warningIgnored) {
            for (Post saved : postRepository.findAllById(savedIds)) saved.setAiWarningIgnored(true);
        }
        events.publishEvent(new PostSavedEvent(savedIds));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("postId", postId);
        data.put("linkedPostId", linkedPostId);
        return ApiResponse.ok(data);
    }

    // ================= 글 상세 =================
    @GetMapping("/{id}")
    @Transactional
    public ApiResponse<Map<String, Object>> detail(@PathVariable Long id,
                                                   HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        Post post = postRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));

        boolean isMine = post.getAuthorId().equals(userId);
        if (!isMine) {
            post.setViewCount(post.getViewCount() + 1);   // 조회수 +1 (본인 제외)
        }

        boolean isOffer = "OFFER".equals(post.getDirection());
        boolean hasSell = post.getMethods().contains("SELL");
        boolean hasRent = post.getMethods().contains("RENT");

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("id", post.getId());
        data.put("direction", post.getDirection());
        data.put("methods", post.getMethods());
        data.put("title", post.getTitle());
        data.put("description", post.getDescription());
        data.put("imageUrls", post.getImageUrls());
        data.put("category", post.getCategory());
        data.put("tags", post.getTags());
        data.put("campus", post.getCampus());
        data.put("isOnline", post.isOnline());

        Map<String, Object> place = null;
        if (!post.isOnline() && post.getPlaceId() != null) {
            place = new LinkedHashMap<>();
            place.put("id", post.getPlaceId());
            place.put("name", MetaController.placeName(post.getPlaceId()));
        }
        data.put("place", place);

        Map<String, Object> condition = new LinkedHashMap<>();
        condition.put("note", post.getConditionNote());
        condition.put("book", post.getConditionBook());
        data.put("condition", condition);

        data.put("price", post.getPrice());
        data.put("originalPrice", post.getOriginalPrice());
        data.put("isGiveaway", isOffer && hasSell && post.getPrice() != null && post.getPrice() == 0);
        data.put("wantedTags", post.getWantedTags());

        // 대여가 있는 글이면 항상 내려줌. 기간이 없으면 minDuration·maxDuration·durationUnit은 null
        Map<String, Object> rent = null;
        if (hasRent) {
            rent = new LinkedHashMap<>();
            if (isOffer) {
                rent.put("price", post.getPrice());
            } else {
                rent.put("desiredPrice", post.getRentDesiredPrice());
            }
            rent.put("minDuration", post.getRentMinDuration());
            rent.put("maxDuration", post.getRentMaxDuration());
            rent.put("durationUnit", post.getRentDurationUnit());
        }
        data.put("rent", rent);
        data.put("rentCount", post.getRentCount());
        data.put("neededDate", post.getNeededDate() == null ? null : post.getNeededDate().toString());
        data.put("deadline", post.getDeadline() == null ? null : post.getDeadline().toString());
        data.put("aiWarningIgnored", post.isAiWarningIgnored());

        data.put("status", post.getStatus());
        data.put("createdAt", PostCardMapper.iso(post.getCreatedAt()));
        data.put("bumpedAt", PostCardMapper.iso(post.getBumpedAt()));
        data.put("likeCount", post.getLikeCount());
        data.put("chatCount", post.getChatCount());
        data.put("viewCount", post.getViewCount());
        data.put("isLiked", likeRepository.existsByUserIdAndPostId(userId, post.getId()));

        // 연결된 글 (판매·교환 ↔ 대여)
        Map<String, Object> linked = null;
        if (post.getLinkedPostId() != null) {
            Post other = postRepository.findById(post.getLinkedPostId()).orElse(null);
            if (other != null) {
                linked = new LinkedHashMap<>();
                linked.put("id", other.getId());
                linked.put("methods", other.getMethods());
                linked.put("title", other.getTitle());
                linked.put("price", other.getPrice());
                linked.put("status", other.getStatus());
                // 연결된 대여 글이 대여 중이면 반납 예정일
                linked.put("dueDate", transactionRepository.findByPostIdAndStatus(other.getId(), "RENTING").stream()
                        .map(Transaction::getDueDate).filter(d -> d != null).findFirst()
                        .map(Object::toString).orElse(null));
            }
        }
        data.put("linkedPost", linked);

        // 작성자
        Map<String, Object> author = null;
        User writer = userRepository.findById(post.getAuthorId()).orElse(null);
        if (writer != null) {
            String firstDept = writer.getDepartments().split(",")[0];
            String badge = MetaController.departmentName(firstDept);
            author = new LinkedHashMap<>();
            author.put("id", writer.getId());
            author.put("nickname", writer.getNickname());
            author.put("departmentBadge", badge != null ? badge : firstDept);
            author.put("completedCount", writer.getCompletedCount());

            // 받은 후기: 평균 별점(없으면 null), 많이 받은 좋았던 점 최대 3개
            List<Review> reviews = reviewRepository.findByTargetIdOrderByIdDesc(writer.getId());
            Double rating = null;
            Map<String, Integer> counts = new LinkedHashMap<>();
            if (!reviews.isEmpty()) {
                int sum = 0;
                for (Review rv : reviews) {
                    sum += rv.getRating();
                    for (String g : rv.getGoodPoints()) {
                        if (ReviewPoints.LABELS.containsKey(g)) counts.merge(g, 1, Integer::sum);
                    }
                }
                rating = Math.round(sum * 10.0 / reviews.size()) / 10.0;
            }
            List<String> keywords = counts.entrySet().stream()
                    .sorted((a, b) -> b.getValue() - a.getValue())
                    .limit(3).map(e -> ReviewPoints.LABELS.get(e.getKey())).toList();
            author.put("reviewCount", reviews.size());
            author.put("rating", rating);
            author.put("reviewKeywords", keywords);
        }
        data.put("author", author);
        data.put("isMine", isMine);

        // 끌올 정보는 내 글일 때만
        if (isMine) {
            Map<String, Object> bump = new LinkedHashMap<>();
            bump.put("remainingToday", bumpService.remainingToday(userId));
            bump.put("nextAvailableAt", PostCardMapper.iso(bumpService.nextAvailableAt(post)));
            data.put("bump", bump);
        }

        return ApiResponse.ok(data);
    }

    // ================= 공통 도우미 =================
    private Post base(Long authorId, String direction, String title, String description,
                      String category, List<String> tags, List<String> images, String campus,
                      boolean online, Integer placeId, String note, List<String> book) {
        Post p = new Post();
        p.setAuthorId(authorId);
        p.setDirection(direction);
        p.setTitle(title);
        p.setDescription(description);
        p.setCategory(category);
        p.setTags(new ArrayList<>(tags));
        p.setImageUrls(new ArrayList<>(images));
        p.setCampus(campus);
        p.setOnline(online);
        p.setPlaceId(placeId);
        p.setConditionNote(note);
        p.setConditionBook(new ArrayList<>(book));
        return p;
    }

    private static List<String> cleanTags(List<String> raw, String label) {
        List<String> out = new ArrayList<>();
        if (raw == null) return out;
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

    private static void checkDuration(Rent r, boolean required) {
        if (required && (r.minDuration() == null || r.maxDuration() == null || r.durationUnit() == null)) {
            throw bad("대여 기간을 입력해 주세요.");
        }
        if (r.durationUnit() != null && !List.of("DAY", "HOUR").contains(r.durationUnit())) {
            throw bad("대여 기간 단위가 올바르지 않아요.");
        }
        if (r.minDuration() != null && r.minDuration() < 1) throw bad("대여 기간이 올바르지 않아요.");
        if (r.maxDuration() != null && r.maxDuration() < 1) throw bad("대여 기간이 올바르지 않아요.");
        if (r.minDuration() != null && r.maxDuration() != null && r.minDuration() > r.maxDuration()) {
            throw bad("최소 기간이 최대 기간보다 길 수 없어요.");
        }
    }

    // 구해요 대여 기간: 최소·최대·단위를 모두 보내거나 모두 안 보냄
    private static void checkPeriodAllOrNone(Integer min, Integer max, String unit) {
        int count = (min != null ? 1 : 0) + (max != null ? 1 : 0) + (unit != null ? 1 : 0);
        if (count != 0 && count != 3) {
            throw bad("대여 기간은 최소·최대·단위를 모두 보내거나 모두 보내지 않아요.");
        }
    }
}