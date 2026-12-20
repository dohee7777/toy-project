package com.sujeong.market.common;

import com.sujeong.market.auth.AuthInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;

    public WebConfig(AuthInterceptor authInterceptor) {
        this.authInterceptor = authInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(authInterceptor)
                .addPathPatterns("/api/**")
                .excludePathPatterns(
                        "/api/health",
                        "/api/auth/email-code",
                        "/api/auth/email-code/verify",
                        "/api/auth/signup",
                        "/api/auth/login",
                        "/api/auth/login/device-verify",
                        "/api/auth/refresh",
                        "/api/auth/password-reset/**",
                        "/api/users/nickname-check",
                        "/api/users/nickname-suggestion",
                        "/api/meta/departments"
                );
    }
}