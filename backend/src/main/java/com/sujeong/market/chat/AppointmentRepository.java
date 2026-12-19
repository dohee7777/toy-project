package com.sujeong.market.chat;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    List<Appointment> findByChatRoomIdOrderByIdDesc(Long chatRoomId);

    List<Appointment> findByStatusAndDate(String status, java.time.LocalDate date);
}