package com.sujeong.market.chat;

import com.sujeong.market.meta.MetaController;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

// 메시지를 명세 모양으로 바꿈. 약속 카드면 appointment, 교환 제안 카드면 proposal 정보를 같이 넣음
@Component
public class ChatMessageMapper {

    private final AppointmentRepository appointmentRepository;
    private final ExchangeProposalRepository proposalRepository;
    private final PostRepository postRepository;
    private final ChatRoomRepository roomRepository;
    private final UserRepository userRepository;

    public ChatMessageMapper(AppointmentRepository appointmentRepository,
                             ExchangeProposalRepository proposalRepository, PostRepository postRepository,
                             ChatRoomRepository roomRepository, UserRepository userRepository) {
        this.appointmentRepository = appointmentRepository;
        this.proposalRepository = proposalRepository;
        this.postRepository = postRepository;
        this.roomRepository = roomRepository;
        this.userRepository = userRepository;
    }

    public Map<String, Object> toMessage(ChatMessage m) {
        return toMessages(List.of(m)).get(0);
    }

    public List<Map<String, Object>> toMessages(List<ChatMessage> messages) {
        // 약속 카드
        Set<Long> appointmentIds = new HashSet<>();
        Set<Long> proposalIds = new HashSet<>();
        for (ChatMessage m : messages) {
            if (m.getAppointmentId() != null) appointmentIds.add(m.getAppointmentId());
            if (m.getExchangeProposalId() != null) proposalIds.add(m.getExchangeProposalId());
        }
        Map<Long, Appointment> appointments = new HashMap<>();
        if (!appointmentIds.isEmpty()) {
            for (Appointment a : appointmentRepository.findAllById(appointmentIds)) appointments.put(a.getId(), a);
        }

        // 교환 제안 카드 + 제안한 글
        Map<Long, ExchangeProposal> proposals = new HashMap<>();
        if (!proposalIds.isEmpty()) {
            for (ExchangeProposal p : proposalRepository.findAllById(proposalIds)) proposals.put(p.getId(), p);
        }
        Map<Long, Post> offeredPosts = loadOfferedPosts(proposals.values());

        List<Map<String, Object>> out = new ArrayList<>();
        for (ChatMessage m : messages) {
            Map<String, Object> msg = new LinkedHashMap<>();
            msg.put("id", m.getId());
            msg.put("chatRoomId", m.getChatRoomId());
            msg.put("senderId", m.getSenderId());
            msg.put("kind", m.getKind());
            msg.put("content", m.getContent());
            msg.put("appointment", m.getAppointmentId() == null ? null
                    : toAppointment(appointments.get(m.getAppointmentId())));
            ExchangeProposal p = m.getExchangeProposalId() == null ? null : proposals.get(m.getExchangeProposalId());
            msg.put("proposal", p == null ? null : buildProposal(p, offeredPosts.get(p.getOfferedPostId())));
            msg.put("identity", "IDENTITY".equals(m.getKind()) ? identity(m.getChatRoomId()) : null);
            msg.put("sentAt", PostCardMapper.iso(m.getCreatedAt()));
            out.add(msg);
        }
        return out;
    }

    // 명세: {id, date, time, place:{id,name}, status, proposedBy, canceledBy}
    public static Map<String, Object> toAppointment(Appointment a) {
        if (a == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("date", a.getDate().toString());
        m.put("time", a.getTime());
        m.put("place", place(a.getPlaceId()));
        m.put("status", a.getStatus());
        m.put("proposedBy", a.getProposedBy());
        m.put("canceledBy", a.getCanceledBy());
        m.put("cancelRequestedBy", a.getCancelRequestedBy());   // ⭐ 합의 취소 요청한 사람 (없으면 null)
        return m;
    }

    // 명세: {id, offeredPost | otherItem, status} + proposedBy
    public Map<String, Object> toProposal(ExchangeProposal p) {
        if (p == null) return null;
        return buildProposal(p, loadOfferedPosts(List.of(p)).get(p.getOfferedPostId()));
    }

    public static Map<String, Object> place(Integer placeId) {
        if (placeId == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", placeId);
        m.put("name", MetaController.placeName(placeId));
        return m;
    }

    private static Map<String, Object> buildProposal(ExchangeProposal p, Post offered) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        Map<String, Object> postMap = null;
        if (offered != null) {
            postMap = new LinkedHashMap<>();
            postMap.put("id", offered.getId());
            postMap.put("title", offered.getTitle());
            postMap.put("thumbnailUrl", offered.getImageUrls().isEmpty() ? null : offered.getImageUrls().get(0));
            postMap.put("price", offered.getPrice());
            postMap.put("status", offered.getStatus());
        }
        m.put("offeredPost", postMap);   // 글이 삭제됐거나 기타 물건이면 null
        m.put("otherItem", p.getOtherItem());
        m.put("status", p.getStatus());
        m.put("proposedBy", p.getProposerId());
        return m;
    }

    // ⭐ 신원 공개 카드: 두 사람의 닉네임·학과·학번(입학 연도) {members:[{userId, nickname, departmentBadge, admissionLabel}]}
    private Map<String, Object> identity(Long chatRoomId) {
        ChatRoom room = roomRepository.findById(chatRoomId).orElse(null);
        if (room == null) return null;
        List<Map<String, Object>> members = new ArrayList<>();
        for (Long id : List.of(room.getOwnerId(), room.getPartnerId())) {
            User u = userRepository.findById(id).orElse(null);
            Map<String, Object> mm = new LinkedHashMap<>();
            mm.put("userId", id);
            mm.put("nickname", u == null ? null : u.getNickname());
            String dept = u == null || u.getDepartments() == null || u.getDepartments().isBlank()
                    ? null : u.getDepartments().split(",")[0];
            mm.put("departmentBadge", dept == null ? null : MetaController.departmentName(dept));
            String sid = u == null ? null : u.getStudentId();
            mm.put("admissionLabel", sid != null && sid.length() >= 4 ? sid.substring(2, 4) + "학번" : null);
            members.add(mm);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("members", members);
        return out;
    }

    private Map<Long, Post> loadOfferedPosts(Iterable<ExchangeProposal> list) {
        Set<Long> ids = new HashSet<>();
        for (ExchangeProposal p : list) {
            if (p.getOfferedPostId() != null) ids.add(p.getOfferedPostId());
        }
        Map<Long, Post> posts = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Post post : postRepository.findAllById(ids)) posts.put(post.getId(), post);
        }
        return posts;
    }
}
