// ============================================================================
//  app/credit-review/annotations.cds — 여신 담당 앱(여신 검토)만의 화면 설정
// ============================================================================
using CreditService as service from '../../srv/credit-service';

// 상세 화면 위쪽 버튼: 한도 확정 / 반려
annotate service.CustomerRequests with @(
  // 이 앱에서는 만들기·고치기·삭제 버튼을 숨김 (서버도 막지만 화면에서도 안 보이게)
  Capabilities.InsertRestrictions.Insertable: false,
  Capabilities.UpdateRestrictions.Updatable : false,
  Capabilities.DeleteRestrictions.Deletable : false,
  UI.Identification: [
    { $Type: 'UI.DataFieldForAction', Action: 'CreditService.approveCredit', Label: '여신한도 확정' },
    { $Type: 'UI.DataFieldForAction', Action: 'CreditService.rejectCredit',  Label: '반려' }
  ]
);

// 버튼을 누르면 뜨는 입력 창의 항목 이름 + 처리 후 화면 새로 읽기
annotate service.CustomerRequests actions {
  approveCredit @Common.SideEffects: { TargetEntities: ['in', 'in/history'] }
    (approvedCreditLimit @title: '확정 여신한도(원)', comment @title: '메모');
  rejectCredit  @Common.SideEffects: { TargetEntities: ['in', 'in/history'] }
    (reason @title: '반려 사유' @UI.MultiLineText);
};