package com.sujeong.market.meta;

import com.sujeong.market.common.ApiResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/meta")
public class MetaController {

    // 임시 목록: 실제 학과 목록을 받으면 교체
    private static final List<Map<String, String>> DEPARTMENTS = List.of(
            Map.of("code", "CSE", "name", "컴퓨터공학과", "college", "미래융합기술공과대학"),
            Map.of("code", "DS", "name", "데이터사이언스전공", "college", "미래융합기술공과대학"),
            Map.of("code", "KOR", "name", "국어국문학과", "college", "인문과학대학"),
            Map.of("code", "ENG", "name", "영어영문학과", "college", "인문과학대학"),
            Map.of("code", "BIZ", "name", "경영학과", "college", "사회과학대학")
    );

    @GetMapping("/departments")
    public ApiResponse<Map<String, Object>> departments(@RequestParam(required = false) String q) {
        List<Map<String, String>> items = DEPARTMENTS.stream()
                .filter(d -> q == null || q.isBlank() || d.get("name").contains(q))
                .toList();
        return ApiResponse.ok(Map.of("items", items));
    }
}