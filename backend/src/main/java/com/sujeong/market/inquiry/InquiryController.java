package com.sujeong.market.inquiry;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 문의하기 (MY-07). 이용 정지 계정도 호출 가능. 답변은 학교 메일로 보내므로 저장만 함.
@RestController
@RequestMapping("/api/inquiries")
public class InquiryController {

    private static final String IMAGE_PREFIX = "https://res.cloudinary.com/o7vmjg6n/";
    private static final List<String> TYPES = List.of(
            "ACCOUNT_AUTH", "SUSPENSION_REPORT", "TRADE", "APP_ERROR", "ETC");

    private final InquiryRepository inquiryRepository;

    public InquiryController(InquiryRepository inquiryRepository) {
        this.inquiryRepository = inquiryRepository;
    }

    public record CreateRequest(String type, String content, List<String> imageUrls) {}

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }

    @PostMapping
    @Transactional
    public ApiResponse<Map<String, Object>> create(@RequestBody CreateRequest req,
                                                   HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);

        if (req.type() == null || !TYPES.contains(req.type())) {
            throw bad("문의 종류가 올바르지 않아요.");
        }
        String content = req.content() == null ? "" : req.content().trim();
        if (content.isEmpty()) throw bad("문의 내용을 입력해 주세요.");
        if (content.length() > 1000) throw bad("문의 내용은 1000자까지 가능해요.");

        List<String> images = req.imageUrls() == null ? List.of() : req.imageUrls();
        if (images.size() > 5) throw bad("사진은 최대 5장까지 가능해요.");
        for (String url : images) {
            if (url == null || !url.startsWith(IMAGE_PREFIX) || url.contains("|") || url.length() > 500) {
                throw bad("이미지 주소가 올바르지 않아요.");
            }
        }

        String joined = images.isEmpty() ? null : String.join("|", images);
        Inquiry saved = inquiryRepository.save(new Inquiry(userId, req.type(), content, joined));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("inquiryId", saved.getId());
        return ApiResponse.ok(data);
    }
}