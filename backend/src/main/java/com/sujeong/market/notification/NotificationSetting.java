package com.sujeong.market.notification;

import jakarta.persistence.*;

// 알림 설정 (명세 8번 MY-05). 저장된 줄이 없으면 전부 켜짐
@Entity
@Table(name = "notification_settings")
public class NotificationSetting {

    @Id
    private Long userId;

    @Column(nullable = false)
    private boolean chat = true;

    @Column(nullable = false)
    private boolean matching = true;    // 명세의 match

    @Column(nullable = false)
    private boolean keyword = true;

    @Column(nullable = false)
    private boolean trade = true;       // 약속·반납일·처분 기한·거래 상태·교환 제안

    protected NotificationSetting() {
    }

    public NotificationSetting(Long userId) {
        this.userId = userId;
    }

    public Long getUserId() { return userId; }
    public boolean isChat() { return chat; }
    public boolean isMatching() { return matching; }
    public boolean isKeyword() { return keyword; }
    public boolean isTrade() { return trade; }

    public void setChat(boolean chat) { this.chat = chat; }
    public void setMatching(boolean matching) { this.matching = matching; }
    public void setKeyword(boolean keyword) { this.keyword = keyword; }
    public void setTrade(boolean trade) { this.trade = trade; }
}
