package com.sujeong.market.book;

import com.sujeong.market.common.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// ⭐ 책 정보 검색 (ISBN·제목). 설정 kakao.rest-api-key가 있으면 카카오 책 검색(정가 포함), 없으면 Google Books(키 필요 없음)
@Component
public class BookClient {

    private static final Logger log = LoggerFactory.getLogger(BookClient.class);

    private final RestClient client;
    private final String kakaoKey;

    public BookClient(@Value("${kakao.rest-api-key:}") String kakaoKey) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(8));
        this.client = RestClient.builder().requestFactory(factory).build();
        this.kakaoKey = kakaoKey == null ? "" : kakaoKey.trim();
    }

    // 결과: [{isbn, title, authors, publisher, price, thumbnailUrl, publishedDate}]
    public List<Map<String, Object>> search(String query, boolean byIsbn, int size) {
        try {
            return kakaoKey.isEmpty() ? google(query, byIsbn, size) : kakao(query, byIsbn, size);
        } catch (Exception e) {
            log.warn("책 검색 실패: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "BOOK_SEARCH_FAILED", "책 정보를 가져오지 못했어요. 직접 입력해 주세요.");
        }
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> kakao(String query, boolean byIsbn, int size) {
        Map<String, Object> res = client.get()
                .uri("https://dapi.kakao.com/v3/search/book?target={t}&size={s}&query={q}",
                        byIsbn ? "isbn" : "title", size, query)
                .header("Authorization", "KakaoAK " + kakaoKey)
                .retrieve().body(Map.class);
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> d : (List<Map<String, Object>>) res.getOrDefault("documents", List.of())) {
            Map<String, Object> b = new LinkedHashMap<>();
            b.put("isbn", isbn13(String.valueOf(d.getOrDefault("isbn", ""))));
            b.put("title", d.get("title"));
            b.put("authors", d.getOrDefault("authors", List.of()));
            b.put("publisher", d.get("publisher"));
            Object price = d.get("price");
            b.put("price", price instanceof Number n && n.intValue() > 0 ? n.intValue() : null);
            String thumb = (String) d.get("thumbnail");
            b.put("thumbnailUrl", thumb == null || thumb.isBlank() ? null : thumb);
            String dt = (String) d.get("datetime");
            b.put("publishedDate", dt == null || dt.length() < 10 ? null : dt.substring(0, 10));
            out.add(b);
        }
        return out;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> google(String query, boolean byIsbn, int size) {
        Map<String, Object> res = client.get()
                .uri("https://www.googleapis.com/books/v1/volumes?q={q}&maxResults={s}",
                        (byIsbn ? "isbn:" : "intitle:") + query, size)
                .retrieve().body(Map.class);
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> item : (List<Map<String, Object>>) res.getOrDefault("items", List.of())) {
            Map<String, Object> v = (Map<String, Object>) item.getOrDefault("volumeInfo", Map.of());
            Map<String, Object> b = new LinkedHashMap<>();
            String isbn = null;
            for (Map<String, Object> id : (List<Map<String, Object>>) v.getOrDefault("industryIdentifiers", List.of())) {
                if ("ISBN_13".equals(id.get("type"))) isbn = String.valueOf(id.get("identifier"));
            }
            b.put("isbn", isbn);
            b.put("title", v.get("title"));
            b.put("authors", v.getOrDefault("authors", List.of()));
            b.put("publisher", v.get("publisher"));
            Integer price = null;
            Map<String, Object> sale = (Map<String, Object>) item.getOrDefault("saleInfo", Map.of());
            if (sale.get("listPrice") instanceof Map<?, ?> lp && lp.get("amount") instanceof Number n && "KRW".equals(lp.get("currencyCode"))) {
                price = n.intValue();
            }
            b.put("price", price);   // Google Books는 정가가 없는 경우가 많음
            Map<String, Object> img = (Map<String, Object>) v.getOrDefault("imageLinks", Map.of());
            String thumb = (String) img.get("thumbnail");
            b.put("thumbnailUrl", thumb == null ? null : thumb.replace("http://", "https://"));
            b.put("publishedDate", v.get("publishedDate"));
            out.add(b);
        }
        return out;
    }

    // 카카오 isbn 칸은 "10자리 13자리"로 와서 13자리를 고름
    private static String isbn13(String raw) {
        String found = null;
        for (String s : raw.trim().split("\\s+")) {
            if (s.length() == 13) return s;
            if (!s.isEmpty()) found = s;
        }
        return found;
    }
}
