package com.sujeong.market.chat;

import com.sujeong.market.meta.MetaController;
import com.sujeong.market.post.PostCardMapper;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

// 메시지를 명세 모양으로 바꿈. 약속 카드면 appointment 정보를 같이 넣음
@Component
public class ChatMessageMapper {

    private final AppointmentRepository appointmentRepository;

    public ChatMessageMapper(AppointmentRepository appointmentRepository) {
        this.appointmentRepository = appointmentRepository;
    }

    public Map<String, Object> toMessage(ChatMessage m) {
        return toMessages(List.of(m)).get(0);
    }

    public List<Map<String, Object>> toMessages(List<ChatMessage> messages) {
        Set<Long> ids = new HashSet<>();
        for (ChatMessage m : messages) {
            if (m.getAppointmentId() != null) ids.add(m.getAppointmentId());
        }
        Map<Long, Appointment> appointments = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Appointment a : appointmentRepository.findAllById(ids)) appointments.put(a.getId(), a);
        }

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
        return m;
    }

    public static Map<String, Object> place(Integer placeId) {
        if (placeId == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", placeId);
        m.put("name", MetaController.placeName(placeId));
        return m;
    }
}