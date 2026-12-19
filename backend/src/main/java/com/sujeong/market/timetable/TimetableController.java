package com.sujeong.market.timetable;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 시간표 캡처 인식 (TT-01). AI 서버(/ai/timetable/parse)를 부르고 공강을 계산해서 돌려줌. 저장은 하지 않음.
@RestController
@RequestMapping("/api/timetable")
public class TimetableController {

    private static final String IMAGE_PREFIX = "https://res.cloudinary.com/o7vmjg6n/";
    private static final List<String> DAYS = List.of("MON", "TUE", "WED", "THU", "FRI", "SAT");
    private static final String TIME_PATTERN = "^([01]\\d|2[0-3]):[0-5]\\d$";
    private static final int DAY_START = 9 * 60;   // 09:00
    private static final int DAY_END = 21 * 60;    // 21:00

    // 실제 측정: 27초~70초 이상. 넉넉하게 90초 기다림
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(90);

    private final RestClient aiClient;

    public TimetableController(@Value("${ai.base-url:http://localhost:8000}") String aiBaseUrl) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(READ_TIMEOUT);
        this.aiClient = RestClient.builder()
                .baseUrl(aiBaseUrl)
                .requestFactory(factory)
                .build();
    }

    public record RecognizeRequest(String imageUrl) {}

    @PostMapping("/recognize")
    public ApiResponse<Map<String, Object>> recognize(@RequestBody RecognizeRequest req) {
        String imageUrl = req == null ? null : req.imageUrl();
        if (imageUrl == null || !imageUrl.startsWith(IMAGE_PREFIX) || imageUrl.length() > 500) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "이미지 주소가 올바르지 않아요.");
        }

        List<Map<String, Object>> classes = new ArrayList<>();
        for (Map<String, Object> raw : callAi(imageUrl)) {
            String day = text(raw.get("day"));
            String start = text(raw.get("start"));
            String end = text(raw.get("end"));
            String name = text(raw.get("name"));
            String room = text(raw.get("room"));
            if (day == null || !DAYS.contains(day)) continue;
            if (start == null || end == null || !start.matches(TIME_PATTERN) || !end.matches(TIME_PATTERN)) continue;
            if (toMin(start) >= toMin(end)) continue;
            if (name == null || name.isBlank()) continue;

            Map<String, Object> c = new LinkedHashMap<>();
            c.put("name", name.strip().length() > 50 ? name.strip().substring(0, 50) : name.strip());
            c.put("day", day);
            c.put("start", start);
            c.put("end", end);
            c.put("room", room == null || room.isBlank() ? null : room.strip());
            classes.add(c);
        }

        if (classes.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_TIMETABLE", "시간표를 읽지 못했어요. 직접 입력해 주세요.");
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("classes", classes);
        data.put("freeSlots", freeSlots(classes));
        return ApiResponse.ok(data);
    }

    // ================= AI 서버 호출 =================
    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> callAi(String imageUrl) {
        long startedAt = System.nanoTime();
        Map<String, Object> body;
        try {
            body = aiClient.post()
                    .uri("/ai/timetable/parse")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("imageUrl", imageUrl))
                    .retrieve()
                    .body(Map.class);
        } catch (RestClientResponseException e) {
            // AI 서버가 오류 응답을 보낸 경우
            String code = null;
            try {
                Map<String, Object> err = e.getResponseBodyAs(Map.class);
                if (err != null) code = text(err.get("code"));
            } catch (Exception ignore) {
                // 에러 본문을 못 읽으면 AI_ERROR로 처리
            }
            if ("NOT_TIMETABLE".equals(code)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_TIMETABLE", "시간표 이미지가 아니에요. 직접 입력해 주세요.");
            }
            if ("INVALID_INPUT".equals(code)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "이미지를 불러올 수 없어요.");
            }
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_ERROR", "시간표를 읽지 못했어요. 직접 입력해 주세요.");
        } catch (ResourceAccessException e) {
            // 연결 실패 또는 시간 초과
            if (isTimeout(e, startedAt)) throw timeoutError();
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_ERROR", "AI 서버에 연결할 수 없어요. 직접 입력해 주세요.");
        } catch (RestClientException e) {
            if (isTimeout(e, startedAt)) throw timeoutError();
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_ERROR", "시간표를 읽지 못했어요. 직접 입력해 주세요.");
        }

        if (body == null || !(body.get("data") instanceof Map<?, ?> data) || !(data.get("classes") instanceof List<?> list)) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_ERROR", "시간표를 읽지 못했어요. 직접 입력해 주세요.");
        }

        List<Map<String, Object>> result = new ArrayList<>();
        for (Object item : list) {
            if (item instanceof Map<?, ?> m) result.add((Map<String, Object>) m);
        }
        return result;
    }

    private static ApiException timeoutError() {
        return new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI_TIMEOUT", "시간표를 읽는 데 시간이 너무 걸려요. 직접 입력해 주세요.");
    }

    // 기다린 시간이 대기 한도에 거의 닿았거나, 예외 안에 시간 초과 흔적이 있으면 시간 초과로 봄
    private static boolean isTimeout(Throwable e, long startedAt) {
        long elapsedMs = (System.nanoTime() - startedAt) / 1_000_000;
        if (elapsedMs >= READ_TIMEOUT.toMillis() - 1000) return true;
        for (Throwable t = e; t != null; t = t.getCause()) {
            if (t instanceof SocketTimeoutException || t instanceof HttpTimeoutException) return true;
            String msg = t.getMessage();
            if (msg != null && msg.toLowerCase().contains("timed out")) return true;
        }
        return false;
    }

    // ================= 공강 계산 (월~토 09:00~21:00, 수업 없는 시간) =================
    private static List<Map<String, Object>> freeSlots(List<Map<String, Object>> classes) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String day : DAYS) {
            List<int[]> busy = new ArrayList<>();
            for (Map<String, Object> c : classes) {
                if (!day.equals(c.get("day"))) continue;
                int s = Math.max(toMin((String) c.get("start")), DAY_START);
                int e = Math.min(toMin((String) c.get("end")), DAY_END);
                if (s < e) busy.add(new int[]{s, e});
            }
            busy.sort(Comparator.comparingInt(a -> a[0]));

            int cur = DAY_START;
            for (int[] b : busy) {
                if (b[0] > cur) out.add(slot(day, cur, b[0]));
                cur = Math.max(cur, b[1]);
            }
            if (cur < DAY_END) out.add(slot(day, cur, DAY_END));
        }
        return out;
    }

    private static Map<String, Object> slot(String day, int start, int end) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("day", day);
        m.put("start", toTime(start));
        m.put("end", toTime(end));
        return m;
    }

    private static int toMin(String t) {
        return Integer.parseInt(t.substring(0, 2)) * 60 + Integer.parseInt(t.substring(3, 5));
    }

    private static String toTime(int min) {
        return String.format("%02d:%02d", min / 60, min % 60);
    }

    private static String text(Object o) {
        return o instanceof String s ? s : null;
    }
}