package com.sujeong.market.chat;

import com.sujeong.market.auth.WsAuthInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final ChatSocketHandler chatSocketHandler;
    private final WsAuthInterceptor wsAuthInterceptor;

    public WebSocketConfig(ChatSocketHandler chatSocketHandler, WsAuthInterceptor wsAuthInterceptor) {
        this.chatSocketHandler = chatSocketHandler;
        this.wsAuthInterceptor = wsAuthInterceptor;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(chatSocketHandler, "/ws/chat")
                .addInterceptors(wsAuthInterceptor)
                .setAllowedOriginPatterns("*");   // TODO: 배포 전에 앱 주소로 좁히기
    }
}