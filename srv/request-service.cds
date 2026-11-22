// ============================================================================
//  srv/request-service.cds — 영업사원용 "거래처 등록 요청" 서비스
//  SAP 비유: MDG에서 요청자가 변경 요청(CR)을 만들고 제출하는 화면. 내 요청만 보입니다.
//  주소: http://localhost:4005/odata/v4/request
// ============================================================================
using { onboarding as db } from '../db/schema';

@requires: 'SalesRep'
service RequestService {

  // 임시 저장(Draft) 가능 + 내가 만든 요청만 보이고 고칠 수 있음
  @odata.draft.enabled
  @restrict: [{ grant: '*', where: 'createdBy = $user' }]
  entity CustomerRequests as projection on db.CustomerRequests actions {
    // 제출: 자동 검증 후 여신 검토로 넘김 (반려 건이면 재제출)
    action submit() returns CustomerRequests;
  };

  // 내 요청의 처리 이력만 조회
  @readonly
  @restrict: [{ grant: 'READ', where: 'request.createdBy = $user' }]
  entity ProcessLogs as projection on db.ProcessLogs;

  @readonly entity RequestStatus as projection on db.RequestStatus;
}

// 영업사원이 직접 입력하면 안 되는 필드 — 시스템이나 다른 역할이 채웁니다.
annotate RequestService.CustomerRequests with {
  requestNo           @readonly;
  status              @readonly;
  approvedCreditLimit @readonly;
  ntsStatusCode       @readonly;
  ntsStatusText       @readonly;
  ntsCheckedAt        @readonly;
  rejectionReason     @readonly;
  createdCustomerNo   @readonly;
  currency            @readonly;   // 통화는 KRW 고정 (8단계: 금액 입력칸을 단순하게)
};