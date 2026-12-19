package com.sujeong.market.review;

import java.util.LinkedHashMap;
import java.util.Map;

// 후기 "좋았던 점" 목록 (코드 → 화면 문구). 순서 = 화면 표시 순서 (피그마 RV-01 2/3 기준)
public final class ReviewPoints {

    public static final Map<String, String> LABELS = new LinkedHashMap<>();

    static {
        LABELS.put("ON_TIME", "시간 약속을 잘 지켜요");
        LABELS.put("AS_DESCRIBED", "설명과 물건이 같아요");
        LABELS.put("KIND", "친절해요");
        LABELS.put("FAST_REPLY", "답장이 빨라요");
        LABELS.put("GOOD_PRICE", "가격이 합리적이에요");
    }

    private ReviewPoints() {
    }
}
