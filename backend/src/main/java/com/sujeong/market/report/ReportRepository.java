package com.sujeong.market.report;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ReportRepository extends JpaRepository<Report, Long> {

    List<Report> findByReporterIdOrderByIdDesc(Long reporterId);

    List<Report> findByTargetUserId(Long targetUserId);

    boolean existsByReporterIdAndTargetTypeAndTargetIdAndStatusIn(Long reporterId, String targetType, Long targetId,
                                                                  Collection<String> statuses);
}
