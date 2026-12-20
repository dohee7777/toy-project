package com.sujeong.market.chat;

import com.sujeong.market.auth.WsAuthInterceptor;
import com.sujeong.market.common.CorsConfig;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final ChatSocketHandler chatSocketHandler;
    private final WsAuthInterceptor wsAuthInterceptor;
    private final String allowedOrigins;

    public WebSocketConfig(ChatSocketHandler chatSocketHandler, WsAuthInterceptor wsAuthInterceptor,
                           @Value("${app.allowed-origins:*}") String allowedOrigins) {
        this.chatSocketHandler = chatSocketHandler;
        this.wsAuthInterceptor = wsAuthInterceptor;
        this.allowedOrigins = allowedOrigins;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(chatSocketHandler, "/ws/chat")
                .addInterceptors(wsAuthInterceptor)
                .setAllowedOriginPatterns(CorsConfig.origins(allowedOrigins).toArray(String[]::new));   // 설정 app.allowed-origins
    }
}