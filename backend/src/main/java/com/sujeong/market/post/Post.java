package com.sujeong.market.post;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "posts")
public class Post {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long authorId;

    @Column(nullable = false, length = 10)
    private String direction;            // OFFER / REQUEST

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> methods = new ArrayList<>();   // SELL, EXCHANGE, RENT, BUY

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 20)
    private String category;

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> tags = new ArrayList<>();

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> imageUrls = new ArrayList<>();

    @Column(length = 10)
    private String campus;

    @Column(name = "is_online", nullable = false)
    private boolean online;

    private Integer placeId;

    @Column(columnDefinition = "TEXT")
    private String conditionNote;

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> conditionBook = new ArrayList<>();

    // 판매가 / 대여료(하루 기준) / 구해요 희망 가격
    private Integer price;
    private Integer originalPrice;

    // 구해요 글의 희망 대여료. BUY와 RENT를 같이 고르면 price는 구매 희망가, 이 값이 희망 대여료
    private Integer rentDesiredPrice;

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> wantedTags = new ArrayList<>();   // 교환 희망 물품

    private Integer rentMinDuration;
    private Integer rentMaxDuration;

    @Column(length = 10)
    private String rentDurationUnit;     // DAY / HOUR

    private LocalDate neededDate;        // 구해요: 필요한 날짜

    private LocalDate deadline;          // ⭐ 처분 기한 (내놓아요): 이 날까지 팔아야 함

    private Boolean aiWarningIgnored;    // ⭐ AI 금지 품목 경고를 무시하고 등록한 글 (null = false)

    @Column(nullable = false, length = 20)
    private String status;

    private Long linkedPostId;           // 판매·교환 글과 대여 글을 서로 연결

    private int rentCount;
    private int likeCount;
    private int chatCount;
    private int viewCount;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime bumpedAt;

    public Long getId() { return id; }

    public Long getAuthorId() { return authorId; }
    public void setAuthorId(Long authorId) { this.authorId = authorId; }

    public String getDirection() { return direction; }
    public void setDirection(String direction) { this.direction = direction; }

    public List<String> getMethods() { return methods; }
    public void setMethods(List<String> methods) { this.methods = methods; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public List<String> getTags() { return tags; }
    public void setTags(List<String> tags) { this.tags = tags; }

    public List<String> getImageUrls() { return imageUrls; }
    public void setImageUrls(List<String> imageUrls) { this.imageUrls = imageUrls; }

    public String getCampus() { return campus; }
    public void setCampus(String campus) { this.campus = campus; }

    public boolean isOnline() { return online; }
    public void setOnline(boolean online) { this.online = online; }

    public Integer getPlaceId() { return placeId; }
    public void setPlaceId(Integer placeId) { this.placeId = placeId; }

    public String getConditionNote() { return conditionNote; }
    public void setConditionNote(String conditionNote) { this.conditionNote = conditionNote; }

    public List<String> getConditionBook() { return conditionBook; }
    public void setConditionBook(List<String> conditionBook) { this.conditionBook = conditionBook; }

    public Integer getPrice() { return price; }
    public void setPrice(Integer price) { this.price = price; }

    public Integer getOriginalPrice() { return originalPrice; }
    public void setOriginalPrice(Integer originalPrice) { this.originalPrice = originalPrice; }

    public Integer getRentDesiredPrice() { return rentDesiredPrice; }
    public void setRentDesiredPrice(Integer rentDesiredPrice) { this.rentDesiredPrice = rentDesiredPrice; }

    public List<String> getWantedTags() { return wantedTags; }
    public void setWantedTags(List<String> wantedTags) { this.wantedTags = wantedTags; }

    public Integer getRentMinDuration() { return rentMinDuration; }
    public void setRentMinDuration(Integer rentMinDuration) { this.rentMinDuration = rentMinDuration; }

    public Integer getRentMaxDuration() { return rentMaxDuration; }
    public void setRentMaxDuration(Integer rentMaxDuration) { this.rentMaxDuration = rentMaxDuration; }

    public String getRentDurationUnit() { return rentDurationUnit; }
    public void setRentDurationUnit(String rentDurationUnit) { this.rentDurationUnit = rentDurationUnit; }

    public LocalDate getNeededDate() { return neededDate; }
    public void setNeededDate(LocalDate neededDate) { this.neededDate = neededDate; }

    public LocalDate getDeadline() { return deadline; }
    public void setDeadline(LocalDate deadline) { this.deadline = deadline; }
    public boolean isAiWarningIgnored() { return Boolean.TRUE.equals(aiWarningIgnored); }
    public void setAiWarningIgnored(boolean v) { this.aiWarningIgnored = v ? Boolean.TRUE : null; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Long getLinkedPostId() { return linkedPostId; }
    public void setLinkedPostId(Long linkedPostId) { this.linkedPostId = linkedPostId; }

    public int getRentCount() { return rentCount; }
    public void setRentCount(int rentCount) { this.rentCount = rentCount; }

    public int getLikeCount() { return likeCount; }
    public void setLikeCount(int likeCount) { this.likeCount = likeCount; }

    public int getChatCount() { return chatCount; }
    public void setChatCount(int chatCount) { this.chatCount = chatCount; }

    public int getViewCount() { return viewCount; }
    public void setViewCount(int viewCount) { this.viewCount = viewCount; }

    public LocalDateTime getCreatedAt() { return createdAt; }

    public LocalDateTime getBumpedAt() { return bumpedAt; }
    public void setBumpedAt(LocalDateTime bumpedAt) { this.bumpedAt = bumpedAt; }
}