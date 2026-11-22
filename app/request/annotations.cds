// ============================================================================
//  app/request/annotations.cds — 영업사원 앱(거래처 등록 요청)만의 화면 설정
// ============================================================================
using RequestService as service from '../../srv/request-service';

// 상세 화면 위쪽 버튼: 제출 (편집 중일 때는 숨김 → 먼저 저장해야 제출 가능)
annotate service.CustomerRequests with @(
  UI.Identification: [
    {
      $Type        : 'UI.DataFieldForAction',
      Action       : 'RequestService.submit',
      Label        : '제출',
      ![@UI.Hidden]: { $edmJson: { $Not: { $Path: 'IsActiveEntity' } } }
    }
  ]
);

// 제출 후 화면의 상태·이력을 새로 읽게 함
annotate service.CustomerRequests actions {
  submit @Common.SideEffects: { TargetEntities: ['in', 'in/history'] };
};