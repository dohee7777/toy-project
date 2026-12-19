package com.sujeong.market.ai;

import com.sujeong.market.common.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// AI 서버 호출 (추천·금지 품목, 글 벡터). 시간표 인식은 TimetableController가 따로 부름.
@Component
public class AiClient {

    private static final Duration ANALYZE_TIMEOUT = Duration.ofSeconds(20);  // AI 쪽 Gemini 타임아웃 15초
    private static final Duration EMBED_TIMEOUT = Duration.ofSeconds(20);    // 첫 모델 로딩 약 12초 (서버 켤 때 미리 한 번 부름)

    private final RestClient analyzeClient;
    private final RestClient embedClient;

    public AiClient(@Value("${ai.base-url:http://localhost:8000}") String baseUrl) {
        this.analyzeClient = build(baseUrl, ANALYZE_TIMEOUT);
        this.embedClient = build(baseUrl, EMBED_TIMEOUT);
    }

    private static RestClient build(String baseUrl, Duration readTimeout) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(readTimeout);
        return RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    // POST /ai/post-analyze → {category, tags, prohibited, prohibitedType, reason}
    public Map<String, Object> postAnalyze(String title, String description) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("title", title);
        body.put("description", description == null ? "" : description);
        return call(analyzeClient, "/ai/post-analyze", body, ANALYZE_TIMEOUT);
    }

    // POST /ai/embed → {postId, vector}
    public List<Double> embed(Long postId, String title, String description, List<String> tags) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("postId", postId);
        body.put("title", title);
        body.put("description", description == null ? "" : description);
        body.put("tags", tags == null ? List.of() : tags);
        Map<String, Object> data = call(embedClient, "/ai/embed", body, EMBED_TIMEOUT);

        if (!(data.get("vector") instanceof List<?> list) || list.isEmpty()) throw aiError();
        List<Double> vector = new ArrayList<>();
        for (Object o : list) {
            if (!(o instanceof Number n)) throw aiError();
            vector.add(n.doubleValue());
        }
        return vector;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> call(RestClient client, String uri, Map<String, Object> body, Duration timeout) {
        long startedAt = System.nanoTime();
        Map<String, Object> res;
        try {
            res = client.post()
                    .uri(uri)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
        } catch (RestClientResponseException e) {
            throw aiError();   // AI 서버가 오류 응답을 줌
        } catch (RestClientException e) {
            if (isTimeout(e, startedAt, timeout)) {
                throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI_TIMEOUT", "AI 응답이 너무 늦어요. 직접 입력해 주세요.");
            }
            throw aiError();   // 연결 실패 등
        }
        if (res == null || !(res.get("data") instanceof Map<?, ?> data)) throw aiError();
        return (Map<String, Object>) data;
    }

    private static ApiException aiError() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "AI_ERROR", "AI 분석에 실패했어요. 직접 입력해 주세요.");
    }

    // 기다린 시간이 한도에 거의 닿았거나, 예외 안에 시간 초과 흔적이 있으면 시간 초과
    private static boolean isTimeout(Throwable e, long startedAt, Duration timeout) {
        long elapsedMs = (System.nanoTime() - startedAt) / 1_000_000;
        if (elapsedMs >= timeout.toMillis() - 1000) return true;
        for (Throwable t = e; t != null; t = t.getCause()) {
            if (t instanceof SocketTimeoutException || t instanceof HttpTimeoutException) return true;
            String msg = t.getMessage();
            if (msg != null && msg.toLowerCase().contains("timed out")) return true;
        }
        return false;
    }
}