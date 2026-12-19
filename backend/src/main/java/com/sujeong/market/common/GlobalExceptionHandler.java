package com.sujeong.market.common;

import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, Object>> handleApi(ApiException e) {
        Map<String, Object> body = body(e.getCode(), e.getMessage());
        body.putAll(e.getExtra());   // 예: PROHIBITED_ITEM이면 prohibited 값이 같이 들어감
        return ResponseEntity.status(e.getStatus()).body(body);
    }

    // 깨진 JSON, 타입이 틀린 값 (예: 문자열이어야 할 곳에 배열)
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadable(Exception e) {
        return ResponseEntity.status(400).body(body("INVALID_INPUT", "요청 형식이 올바르지 않아요."));
    }

    // 숫자 자리에 글자 (예: size=abc, /posts/abc)
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Map<String, Object>> handleTypeMismatch(Exception e) {
        return ResponseEntity.status(400).body(body("INVALID_INPUT", "요청 값의 형식이 올바르지 않아요."));
    }

    // 꼭 필요한 쿼리 값이 빠짐 (예: nickname-check에 nickname이 없음)
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<Map<String, Object>> handleMissingParam(Exception e) {
        return ResponseEntity.status(400).body(body("INVALID_INPUT", "필수 값이 빠졌어요."));
    }

    @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNotFound(Exception e) {
        return ResponseEntity.status(404).body(body("NOT_FOUND", "찾을 수 없는 주소예요."));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleOther(Exception e) {
        e.printStackTrace();
        return ResponseEntity.status(500).body(body("INTERNAL_ERROR", "서버 오류가 발생했어요."));
    }

    private Map<String, Object> body(String code, String message) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("success", false);
        map.put("code", code);
        map.put("message", message);
        return map;
    }
}