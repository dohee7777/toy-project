package com.sujeong.market.report;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

// 명세 9번 ⭐ 신고
@RestController
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    // 캡처는 screenshotUrls(최대 5장). 명세의 screenshotUrl(1장)로 보내도 받음
    public record ReportRequest(String targetType, Long targetId, List<String> reasons, String description,
                                String screenshotUrl, List<String> screenshotUrls) {}

    @PostMapping("/api/reports")
    public ApiResponse<Map<String, Object>> report(@RequestBody ReportRequest req, HttpServletRequest request) {
        if (req == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "요청 형식이 올바르지 않아요.");
        }
        List<String> shots = req.screenshotUrls() == null ? new ArrayList<>() : new ArrayList<>(req.screenshotUrls());
        if (req.screenshotUrl() != null && !req.screenshotUrl().isBlank()) shots.add(0, req.screenshotUrl());
        return ApiResponse.ok(reportService.report(userId(request), req.targetType(), req.targetId(),
                req.reasons(), req.description(), shots));
    }

    @GetMapping("/api/reports/me")
    public ApiResponse<Map<String, Object>> mine(@RequestParam(required = false) String cursor,
                                                 @RequestParam(defaultValue = "20") int size,
                                                 HttpServletRequest request) {
        return ApiResponse.ok(reportService.mine(userId(request), cursor, size));
    }

    // 신고 화면의 사유 선택지 [{code, label}]
    @GetMapping("/api/meta/report-reasons")
    public ApiResponse<List<Map<String, Object>>> reasons() {
        return ApiResponse.ok(ReportService.reasonList());
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute(AuthInterceptor.USER_ID);
    }
}
