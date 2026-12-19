package com.sujeong.market.common;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

// @Async 사용 (글 등록 후 매칭 알림을 응답과 따로 계산)
@Configuration
@EnableAsync
public class AsyncConfig {
}
