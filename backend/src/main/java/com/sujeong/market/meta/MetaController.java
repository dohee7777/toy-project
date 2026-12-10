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

    public record Dept(String college, String name, String code) {}

    // 주의: code는 가입한 유저의 DB에 저장되므로 한 번 정하면 바꾸지 않기. 이름만 고칠 것.
    // 기준: 2027학년도 수시 모집요강(캠퍼스 소개) + 현재 재학생용 AI융합학부
    private static final List<Dept> DEPARTMENTS = List.of(
            // 인문융합예술대학
            d("인문융합예술대학", "국어국문학과", "KOR"),
            d("인문융합예술대학", "영어영문학과", "ENG"),
            d("인문융합예술대학", "독일어문·문화학과", "GER"),
            d("인문융합예술대학", "프랑스어문·문화학과", "FRE"),
            d("인문융합예술대학", "일본어문·문화학과", "JPN"),
            d("인문융합예술대학", "중국어문·문화학과", "CHN"),
            d("인문융합예술대학", "사학과", "HIS"),
            d("인문융합예술대학", "문화예술경영학과", "CAM"),
            d("인문융합예술대학", "미디어영상연기학과", "ACT"),
            d("인문융합예술대학", "현대실용음악학과", "PMU"),
            d("인문융합예술대학", "무용예술학과", "DAN"),
            // 사회과학대학
            d("사회과학대학", "정치외교학과", "POL"),
            d("사회과학대학", "심리학과", "PSY"),
            d("사회과학대학", "지리학과", "GEO"),
            d("사회과학대학", "경제학과", "ECO"),
            d("사회과학대학", "미디어커뮤니케이션학과", "MCOM"),
            d("사회과학대학", "경영학과", "BIZ"),
            d("사회과학대학", "사회복지학과", "SWK"),
            // 법과대학
            d("법과대학", "법학부", "LAW"),
            // 자연과학대학
            d("자연과학대학", "수리통계데이터사이언스학부", "DS"),
            d("자연과학대학", "화학·에너지융합학부", "CHEM"),
            d("자연과학대학", "바이오헬스융합학부", "BHS"),
            // IT융합대학
            d("IT융합대학", "AI융합학부", "AIF"),
            d("IT융합대학", "AI융합학과", "AI"),
            d("IT융합대학", "융합AI반도체공학과", "AISEMI"),
            d("IT융합대학", "컴퓨터공학과", "CSE"),
            d("IT융합대학", "융합보안공학과", "SEC"),
            d("IT융합대학", "서비스디자인공학과", "SDE"),
            // 공과대학
            d("공과대학", "청정신소재공학과", "CNM"),
            d("공과대학", "바이오식품공학과", "BFE"),
            d("공과대학", "바이오신약의과학부", "BPM"),
            // 간호대학
            d("간호대학", "간호학과", "NUR"),
            // 생활산업대학
            d("생활산업대학", "스포츠과학부", "SPT"),
            d("생활산업대학", "의류산업학과", "CLO"),
            d("생활산업대학", "소비자산업학과", "CON"),
            d("생활산업대학", "뷰티산업학과", "BEA"),
            // 사범대학
            d("사범대학", "교육학과", "EDU"),
            d("사범대학", "사회교육과", "SED"),
            d("사범대학", "윤리교육과", "ETH"),
            d("사범대학", "한문교육과", "HAN"),
            d("사범대학", "유아교육과", "ECE"),
            // 미술대학
            d("미술대학", "동양화과", "ORI"),
            d("미술대학", "서양화과", "WES"),
            d("미술대학", "조소과", "SCU"),
            d("미술대학", "공예과", "CRA"),
            d("미술대학", "디자인과", "DES"),
            // 음악대학
            d("음악대학", "성악과", "VOC"),
            d("음악대학", "기악과", "INS"),
            d("음악대학", "작곡과", "COM"),
            // 창의융합대학
            d("창의융합대학", "창의융합학부", "CFS")
    );

    private static Dept d(String college, String name, String code) {
        return new Dept(college, name, code);
    }

    @GetMapping("/departments")
    public ApiResponse<Map<String, Object>> departments(
            @RequestParam(required = false) String q) {
        List<Dept> result = DEPARTMENTS;
        if (q != null && !q.isBlank()) {
            String keyword = q.trim().replace(" ", "");
            result = DEPARTMENTS.stream()
                    .filter(dept -> dept.name().contains(keyword))
                    .toList();
        }
        return ApiResponse.ok(Map.<String, Object>of("items", result));
    }
}