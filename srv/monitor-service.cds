// ============================================================================
//  srv/monitor-service.cds — 전체 요청 현황 "조회 전용" 서비스
//  SAP 비유: 조회 트랜잭션(예: 변경 요청 모니터링 화면). 등록·수정 버튼이 없는 화면.
//  주소: http://localhost:4005/odata/v4/monitor
//  1단계에서는 데이터 모델을 눈으로 확인하는 용도이고, 2단계에서 권한을 붙입니다.
// ============================================================================
using { onboarding as db } from '../db/schema';

service MonitorService {
  @readonly entity CustomerRequests   as projection on db.CustomerRequests;
  @readonly entity RequestAttachments as projection on db.RequestAttachments;
  @readonly entity ProcessLogs        as projection on db.ProcessLogs;
  @readonly entity RequestStatus      as projection on db.RequestStatus;
}