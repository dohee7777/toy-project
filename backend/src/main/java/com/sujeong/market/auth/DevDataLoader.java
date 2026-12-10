package com.sujeong.market.auth;

import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@Profile("!prod")
public class DevDataLoader implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DevDataLoader(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        for (int i = 1; i <= 3; i++) {
            String studentId = "2025000" + i;
            if (!userRepository.existsByStudentId(studentId)) {
                userRepository.save(new User(
                        studentId,
                        passwordEncoder.encode("test1234!"),
                        "테스트" + i,
                        "CSE",
                        "SUJEONG"));
            }
        }
    }
}