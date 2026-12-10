package com.sujeong.market.user;

import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {
    boolean existsByStudentId(String studentId);
    boolean existsByNickname(String nickname);
    java.util.Optional<User> findByStudentId(String studentId);
}