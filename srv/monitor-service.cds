// ============================================================================
//  srv/monitor-service.cds — 전체 요청 현황 "조회 전용" 서비스
//  SAP 비유: 조회 트랜잭션(예: 변경 요청 모니터링 화면). 등록·수정 버튼이 없는 화면.
//  주소: http://localhost:4005/odata/v4/monitor
//  여신 담당·마스터 담당만 볼 수 있습니다(감사·현황 확인용).
// ============================================================================
using { onboarding as db } from '../db/schema';

@requires: ['CreditAnalyst', 'MasterDataSteward']
service MonitorService {
  @readonly entity CustomerRequests   as projection on db.CustomerRequests;
  @readonly entity RequestAttachments as projection on db.RequestAttachments;
  @readonly entity ProcessLogs        as projection on db.ProcessLogs;
  @readonly entity RequestStatus      as projection on db.RequestStatus;
}