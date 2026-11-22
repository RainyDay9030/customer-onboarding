// ============================================================================
//  srv/master-service.cds — 마스터 데이터 담당자용 "최종 승인" 서비스
//  SAP 비유: MDG 최종 승인자. 승인하면 BP(거래처 마스터)가 생성됩니다.
//  주소: http://localhost:4005/odata/v4/master
// ============================================================================
using { onboarding as db } from '../db/schema';

@requires: 'MasterDataSteward'
@path    : '/odata/v4/master'
service MasterDataService {

  @restrict: [{ grant: ['READ', 'approveMaster', 'rejectMaster'] }]
  entity CustomerRequests as projection on db.CustomerRequests where status.code <> 'NEW' actions {
    // 최종 승인 → 거래처 마스터 생성
    action approveMaster() returns CustomerRequests;
    // 반려 → 영업사원에게 돌려보냄 (사유 필수)
    action rejectMaster(reason : String(500) @mandatory) returns CustomerRequests;
  };

  @readonly entity RequestAttachments as projection on db.RequestAttachments;  // 첨부는 보기·내려받기만
  @readonly entity ProcessLogs   as projection on db.ProcessLogs;
  @readonly entity RequestStatus as projection on db.RequestStatus;
}