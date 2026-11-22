// ============================================================================
//  srv/credit-service.cds — 여신 담당자용 "여신 검토" 서비스
//  SAP 비유: 여신 관리(UKM_BP)에서 한도를 정하는 담당자의 작업함.
//  주소: http://localhost:4005/odata/v4/credit
// ============================================================================
using { onboarding as db } from '../db/schema';

@requires: 'CreditAnalyst'
service CreditService {

  // 제출된 요청만 보입니다(작성 중인 NEW 요청은 영업사원의 것이라 숨김).
  // 조회 + 두 액션만 허용 (등록·수정·삭제 불가)
  @restrict: [{ grant: ['READ', 'approveCredit', 'rejectCredit'] }]
  entity CustomerRequests as projection on db.CustomerRequests where status.code <> 'NEW' actions {
    // 여신한도 확정 → 최종 승인 대기로
    action approveCredit(approvedCreditLimit : Decimal(15, 2) @mandatory, comment : String(500)) returns CustomerRequests;
    // 반려 → 영업사원에게 돌려보냄 (사유 필수)
    action rejectCredit(reason : String(500) @mandatory) returns CustomerRequests;
  };

  @readonly entity RequestAttachments as projection on db.RequestAttachments;  // 첨부는 보기·내려받기만
  @readonly entity ProcessLogs   as projection on db.ProcessLogs;
  @readonly entity RequestStatus as projection on db.RequestStatus;
}