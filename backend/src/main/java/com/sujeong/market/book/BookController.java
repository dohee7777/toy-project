package com.sujeong.market.book;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

// ⭐ 책 정보 자동 입력 (WR-01A·WR-01B, 명세 4번 ISBN 검색)
@RestController
public class BookController {

    private final BookClient bookClient;

    public BookController(BookClient bookClient) {
        this.bookClient = bookClient;
    }

    // ISBN(10자리 또는 13자리, - 있어도 됨) → {isbn, title, authors, publisher, price(정가, 모르면 null), thumbnailUrl, publishedDate}
    @GetMapping("/api/books/isbn/{isbn}")
    public ApiResponse<Map<String, Object>> byIsbn(@PathVariable String isbn) {
        String clean = isbn == null ? "" : isbn.replace("-", "").trim().toUpperCase();
        if (!clean.matches("\\d{13}|\\d{9}[\\dX]")) throw bad("ISBN은 10자리 또는 13자리 숫자예요.");
        List<Map<String, Object>> found = bookClient.search(clean, true, 1);
        if (found.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "책을 찾을 수 없어요. 직접 입력해 주세요.");
        return ApiResponse.ok(found.get(0));
    }

    // 책 제목으로 찾기 (개발 전달 문서: 제목·ISBN 검색) → {items:[같은 모양]}
    @GetMapping("/api/books/search")
    public ApiResponse<Map<String, Object>> search(@RequestParam(required = false) String q,
                                                   @RequestParam(defaultValue = "10") int size) {
        String query = q == null ? "" : q.trim();
        if (query.isEmpty() || query.length() > 100) throw bad("검색어를 입력해 주세요.");
        if (size < 1) size = 1;
        if (size > 20) size = 20;
        return ApiResponse.ok(Map.of("items", bookClient.search(query, false, size)));
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}
