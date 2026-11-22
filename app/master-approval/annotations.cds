// ============================================================================
//  app/master-approval/annotations.cds — 마스터 담당 앱(최종 승인)만의 화면 설정
// ============================================================================
using MasterDataService as service from '../../srv/master-service';

// 상세 화면 위쪽 버튼: 최종 승인(거래처 생성) / 반려
annotate service.CustomerRequests with @(
  // 이 앱에서는 만들기·고치기·삭제 버튼을 숨김 (서버도 막지만 화면에서도 안 보이게)
  Capabilities.InsertRestrictions.Insertable: false,
  Capabilities.UpdateRestrictions.Updatable : false,
  Capabilities.DeleteRestrictions.Deletable : false,
  UI.Identification: [
    { $Type: 'UI.DataFieldForAction', Action: 'MasterDataService.approveMaster', Label: '최종 승인 (거래처 생성)' },
    { $Type: 'UI.DataFieldForAction', Action: 'MasterDataService.rejectMaster',  Label: '반려' }
  ]
);

annotate service.CustomerRequests actions {
  approveMaster @Common.SideEffects: { TargetEntities: ['in', 'in/history'] };
  rejectMaster  @Common.SideEffects: { TargetEntities: ['in', 'in/history'] }
    (reason @title: '반려 사유' @UI.MultiLineText);
};