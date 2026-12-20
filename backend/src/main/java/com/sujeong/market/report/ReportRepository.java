package com.sujeong.market.report;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;

public interface ReportRepository extends JpaRepository<Report, Long> {

    List<Report> findByReporterIdOrderByIdDesc(Long reporterId);

    List<Report> findByTargetUserId(Long targetUserId);

    boolean existsByReporterIdAndTargetTypeAndTargetIdAndStatusIn(Long reporterId, String targetType, Long targetId,
                                                                  Collection<String> statuses);

    // 처리가 끝났는데(RESOLVED·NO_VIOLATION) 아직 결과 알림을 안 보낸 신고
    @Query("select r from Report r where r.status in ('RESOLVED', 'NO_VIOLATION') "
            + "and (r.resultNotified is null or r.resultNotified = false)")
    List<Report> findResultNotNotified();
}
