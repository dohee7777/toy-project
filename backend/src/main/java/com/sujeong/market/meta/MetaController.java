package com.sujeong.market.meta;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import org.springframework.http.HttpStatus;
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

    public record Category(String code, String name) {}

    public record Place(int id, String campus, String name, String description) {}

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

    // 명세 1번 '카테고리 코드' 기준
    private static final List<Category> CATEGORIES = List.of(
            new Category("BOOK", "교재·도서"),
            new Category("CLOTHES", "과잠·의류"),
            new Category("ELECTRONICS", "전자기기"),
            new Category("LIVING", "생활·자취"),
            new Category("ONLINE", "온라인 상품"),
            new Category("ETC", "기타")
    );

    // 거래 장소 목록 (팀에서 정한 목록). 앱에는 이 순서대로 보임.
    // 주의: id는 글에 저장되므로 한 번 정하면 바꾸거나 다른 장소에 다시 쓰지 않기.
    // 폐지된 id: 5 (운정 학생식당 앞). 새 장소는 12번부터 붙이기.
    private static final List<Place> PLACES = List.of(
            // 수정캠퍼스
            new Place(6, "SUJEONG", "성신관 앞", "성신관 입구"),
            new Place(7, "SUJEONG", "수정관 앞", "수정관 입구"),
            new Place(2, "SUJEONG", "중앙도서관 앞", "중앙도서관 입구"),
            new Place(3, "SUJEONG", "학생회관 앞", "학생회관 입구"),
            new Place(1, "SUJEONG", "정문 앞", "수정캠퍼스 정문"),
            // 운정그린캠퍼스
            new Place(8, "UNJEONG", "A동", "운정그린캠퍼스 A동"),
            new Place(9, "UNJEONG", "B동", "운정그린캠퍼스 B동"),
            new Place(10, "UNJEONG", "C동", "운정그린캠퍼스 C동"),
            new Place(4, "UNJEONG", "정문 앞", "운정그린캠퍼스 정문")
    );

    private static Dept d(String college, String name, String code) {
        return new Dept(college, name, code);
    }

    // 다른 곳(글 상세 등)에서 이름을 찾을 때 쓰기. 없으면 null
    public static String departmentName(String code) {
        for (Dept dept : DEPARTMENTS) {
            if (dept.code().equals(code)) return dept.name();
        }
        return null;
    }

    public static String placeName(Integer id) {
        if (id == null) return null;
        for (Place place : PLACES) {
            if (place.id() == id) return place.name();
        }
        return null;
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

    @GetMapping("/categories")
    public ApiResponse<Map<String, Object>> categories() {
        return ApiResponse.ok(Map.<String, Object>of("items", CATEGORIES));
    }

    // 캠퍼스의 거래 장소 목록 (약속 추천에서 사용)
    public static List<Place> placesOf(String campus) {
        if (campus == null) return PLACES;
        return PLACES.stream().filter(p -> p.campus().equals(campus)).toList();
    }

    @GetMapping("/places")
    public ApiResponse<Map<String, Object>> places(
            @RequestParam(required = false) String campus) {
        List<Place> result = PLACES;
        if (campus != null && !campus.isBlank()) {
            if (!"SUJEONG".equals(campus) && !"UNJEONG".equals(campus)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "캠퍼스 값이 올바르지 않아요.");
            }
            result = PLACES.stream()
                    .filter(place -> place.campus().equals(campus))
                    .toList();
        }
        return ApiResponse.ok(Map.<String, Object>of("items", result));
    }
}