package com.sujeong.market.freetime;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

// 내 공강 시간표 (TT-01). 수업 목록은 본인에게만 보임.
@RestController
@RequestMapping("/api/users/me/free-times")
public class FreeTimeController {

    private static final List<String> DAYS = List.of("MON", "TUE", "WED", "THU", "FRI", "SAT");
    private static final int OPEN = 9 * 60;     // 09:00
    private static final int CLOSE = 21 * 60;   // 21:00
    private static final int MAX_ITEMS = 100;
    private static final Pattern TIME = Pattern.compile("^([01]\\d|2[0-3]):[0-5]\\d$");

    private final FreeTimeRepository freeTimeRepository;

    public FreeTimeController(FreeTimeRepository freeTimeRepository) {
        this.freeTimeRepository = freeTimeRepository;
    }

    public record Slot(String day, String start, String end) {}
    public record ClassItem(String name, String day, String start, String end) {}
    public record SaveRequest(List<Slot> slots, List<ClassItem> classes) {}

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }

    // ================= 조회 =================
    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> get(HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        return ApiResponse.ok(toResponse(userId));
    }

    // ================= 저장 (전체 교체) =================
    @PutMapping
    @Transactional
    public ApiResponse<Map<String, Object>> put(@RequestBody SaveRequest req, HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);

        boolean hasSlots = req.slots() != null;
        boolean hasClasses = req.classes() != null;
        if (hasSlots == hasClasses) {
            throw bad("slots나 classes 중 하나만 보내 주세요.");
        }

        List<FreeTime> toSave = new ArrayList<>();

        if (hasClasses) {
            if (req.classes().size() > MAX_ITEMS) throw bad("수업은 최대 " + MAX_ITEMS + "개까지 저장할 수 있어요.");
            Map<String, List<int[]>> busyByDay = new LinkedHashMap<>();
            for (ClassItem c : req.classes()) {
                if (c == null) throw bad("수업 형식이 올바르지 않아요.");
                String name = c.name() == null ? "" : c.name().trim();
                if (name.isEmpty() || name.length() > 50) throw bad("수업 이름은 1~50자로 입력해 주세요.");
                int[] range = parseRange(c.day(), c.start(), c.end());
                toSave.add(new FreeTime(userId, "CLASS", name, c.day(), c.start(), c.end()));
                busyByDay.computeIfAbsent(c.day(), d -> new ArrayList<>()).add(range);
            }
            // 수업이 없는 시간을 공강으로 계산 (월~토 09:00~21:00)
            for (String day : DAYS) {
                List<int[]> busy = merge(busyByDay.getOrDefault(day, List.of()));
                int cursor = OPEN;
                for (int[] b : busy) {
                    int s = Math.max(b[0], OPEN);
                    int e = Math.min(b[1], CLOSE);
                    if (e <= s) continue;
                    if (s > cursor) toSave.add(slot(userId, day, cursor, s));
                    cursor = Math.max(cursor, e);
                }
                if (cursor < CLOSE) toSave.add(slot(userId, day, cursor, CLOSE));
            }
        } else {
            if (req.slots().size() > MAX_ITEMS) throw bad("공강은 최대 " + MAX_ITEMS + "개까지 저장할 수 있어요.");
            Map<String, List<int[]>> freeByDay = new LinkedHashMap<>();
            for (Slot s : req.slots()) {
                if (s == null) throw bad("공강 형식이 올바르지 않아요.");
                int[] range = parseRange(s.day(), s.start(), s.end());
                if (range[0] < OPEN || range[1] > CLOSE) throw bad("공강은 09:00~21:00 안에서만 고를 수 있어요.");
                freeByDay.computeIfAbsent(s.day(), d -> new ArrayList<>()).add(range);
            }
            for (String day : DAYS) {
                for (int[] r : merge(freeByDay.getOrDefault(day, List.of()))) {
                    toSave.add(slot(userId, day, r[0], r[1]));
                }
            }
        }

        freeTimeRepository.deleteByUserId(userId);
        freeTimeRepository.saveAll(toSave);
        return ApiResponse.ok(toResponse(userId));
    }

    // ================= 도우미 =================
    private Map<String, Object> toResponse(Long userId) {
        List<FreeTime> all = freeTimeRepository.findByUserIdOrderByIdAsc(userId);
        Comparator<FreeTime> order = Comparator
                .comparingInt((FreeTime f) -> DAYS.indexOf(f.getDayOfWeek()))
                .thenComparingInt(f -> toMin(f.getStartTime()));

        List<Map<String, Object>> classes = new ArrayList<>();
        List<Map<String, Object>> slots = new ArrayList<>();
        all.stream().sorted(order).forEach(f -> {
            Map<String, Object> m = new LinkedHashMap<>();
            if ("CLASS".equals(f.getKind())) {
                m.put("name", f.getName());
                m.put("day", f.getDayOfWeek());
                m.put("start", f.getStartTime());
                m.put("end", f.getEndTime());
                classes.add(m);
            } else {
                m.put("day", f.getDayOfWeek());
                m.put("start", f.getStartTime());
                m.put("end", f.getEndTime());
                slots.add(m);
            }
        });

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("classes", classes);
        data.put("slots", slots);
        return data;
    }

    // 요일·시각을 검사하고 분 단위 [시작, 끝]으로 바꿈
    private static int[] parseRange(String day, String start, String end) {
        if (day == null || !DAYS.contains(day)) throw bad("요일은 MON~SAT 중 하나여야 해요.");
        if (start == null || end == null || !TIME.matcher(start).matches() || !TIME.matcher(end).matches()) {
            throw bad("시각은 HH:mm 형식이어야 해요.");
        }
        int s = toMin(start);
        int e = toMin(end);
        if (s >= e) throw bad("시작 시각이 끝나는 시각보다 빨라야 해요.");
        return new int[]{s, e};
    }

    private static FreeTime slot(Long userId, String day, int start, int end) {
        return new FreeTime(userId, "SLOT", null, day, fmt(start), fmt(end));
    }

    // 겹치거나 맞닿은 구간을 합침
    private static List<int[]> merge(List<int[]> list) {
        List<int[]> sorted = new ArrayList<>(list);
        sorted.sort(Comparator.comparingInt(a -> a[0]));
        List<int[]> out = new ArrayList<>();
        for (int[] r : sorted) {
            if (!out.isEmpty() && r[0] <= out.get(out.size() - 1)[1]) {
                int[] last = out.get(out.size() - 1);
                last[1] = Math.max(last[1], r[1]);
            } else {
                out.add(new int[]{r[0], r[1]});
            }
        }
        return out;
    }

    private static int toMin(String hhmm) {
        return Integer.parseInt(hhmm.substring(0, 2)) * 60 + Integer.parseInt(hhmm.substring(3, 5));
    }

    private static String fmt(int minutes) {
        return String.format("%02d:%02d", minutes / 60, minutes % 60);
    }
}