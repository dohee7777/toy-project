package com.sujeong.market.common;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

import java.util.List;

// 웹 브라우저(Expo 웹 등)에서 API를 부를 수 있게 허용. 폰 앱은 필요 없음.
// 허용 주소는 설정 app.allowed-origins (쉼표로 구분, 기본 * = 전부). 배포할 때 실제 웹 주소로 바꿈
@Configuration
public class CorsConfig {

    @Bean
    public CorsFilter corsFilter(@Value("${app.allowed-origins:*}") String allowedOrigins) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(origins(allowedOrigins));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return new CorsFilter(source);
    }

    // "a,b" → [a, b]. WebSocket 설정에서도 같이 씀
    public static List<String> origins(String value) {
        List<String> out = java.util.Arrays.stream(value.split(","))
                .map(String::trim).filter(s -> !s.isEmpty()).toList();
        return out.isEmpty() ? List.of("*") : out;
    }
}