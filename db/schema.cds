// ============================================================================
//  db/schema.cds — 신규 거래처 등록 요청·승인 시스템의 데이터 모델
//  SAP 비유: SE11에서 만드는 "테이블 정의"에 해당합니다.
//  실제 SAP에서는 MDG 변경 요청(CR)이 임시 영역에 데이터를 담아 두었다가
//  최종 승인 때 BP(KNA1·KNVV·KNB1·여신 세그먼트)로 "활성화"합니다.
//  여기서는 CustomerRequests 한 테이블이 그 "임시 영역" 역할을 합니다.
// ============================================================================
namespace onboarding;

using {
  cuid,     // 키 ID(UUID) 자동 생성 — SAP의 GUID 키
  managed,  // createdAt/createdBy/modifiedAt/modifiedBy 자동 기록 — 누가·언제
  sap.common.CodeList // 코드 + 이름 + 설명 — SAP의 "값 테이블(Check Table)"
} from '@sap/cds/common';

// ----------------------------------------------------------------------------
//  처리 단계(무엇을) — SE11 "도메인 고정값"에 해당. 이 값들 외에는 쓰지 않습니다.
// ----------------------------------------------------------------------------
type ProcessAction : String(20) enum {
  CREATE;          // 요청 작성(최초 저장)
  SUBMIT;          // 제출(자동 검증 통과) → 여신 검토로
  CREDIT_APPROVE;  // 여신 담당: 한도 확정 → 마스터 승인으로
  CREDIT_REJECT;   // 여신 담당: 반려
  MASTER_APPROVE;  // 마스터 담당: 최종 승인 → 거래처 생성
  MASTER_REJECT;   // 마스터 담당: 반려
  RESUBMIT;        // 영업사원: 반려 건 수정 후 재제출
}

// ----------------------------------------------------------------------------
//  요청 상태 — SAP MDG 변경 요청(CR)의 상태에 해당 (값 테이블)
// ----------------------------------------------------------------------------
entity RequestStatus : CodeList {
  key code        : String(20);
      criticality : Integer; // Fiori 색상: 0 회색, 1 빨강, 2 노랑, 3 초록
}

// ----------------------------------------------------------------------------
//  거래처 등록 요청 (헤더) — MDG CR + 임시 BP 데이터
// ----------------------------------------------------------------------------
entity CustomerRequests : cuid, managed {
  requestNo            : String(12);  // 요청 번호(예: REQ-0001) — MDG CR 번호
  status               : Association to RequestStatus default 'NEW';

  // ① 일반 데이터 — BP 일반(BUT000) / 고객 일반(KNA1) / 주소(ADRC)
  companyName          : String(40);  // 상호 — BUT000-NAME_ORG1 (KNA1-NAME1)
  bizRegNo             : String(10);  // 사업자등록번호, 하이픈 없는 숫자 10자리
                                      //   — KNA1-STCD2(세금번호 2), BP 세금번호 DFKKBPTAXNUM
  representative       : String(30);  // 대표자명 — KNA1-J_1KFREPRE (한국 현지화 필드)
  businessType         : String(30);  // 업태 — KNA1-J_1KFTBUS
  businessItem         : String(30);  // 종목 — KNA1-J_1KFTIND
  postalCode           : String(10);  // 우편번호 — ADRC-POST_CODE1
  address              : String(60);  // 기본 주소(도로명) — ADRC-STREET
  addressDetail        : String(40);  // 상세 주소 — ADRC-STR_SUPPL1
  country              : String(2) default 'KR'; // 국가 — KNA1-LAND1
  phone                : String(20);  // 대표 전화 — ADRC-TEL_NUMBER

  // ② 회사코드 데이터 — KNB1 (BP 역할 FLCU00: FI 고객)
  companyCode          : String(4) default '1000'; // 회사코드 — KNB1-BUKRS

  // ③ 판매 영역 데이터 — KNVV (BP 역할 FLCU01: 고객)
  salesOrg             : String(4);   // 영업조직 — KNVV-VKORG
  distributionChannel  : String(2);   // 유통경로 — KNVV-VTWEG
  division             : String(2);   // 제품군 — KNVV-SPART

  // ④ 여신 데이터 — 여신 세그먼트 UKMBP_CMS_SGM (BP 역할 UKM000)
  requestedCreditLimit : Decimal(15, 2);  // 희망 여신한도 — 영업사원 입력
  approvedCreditLimit  : Decimal(15, 2);  // 확정 여신한도 — 여신 담당 입력 (CREDIT_LIMIT)
  currency             : String(3) default 'KRW'; // 통화 — WAERS

  // ⑤ 자동 검증 결과 — MDG의 검증 규칙(BRF+) 결과에 해당 (5단계에서 채움)
  ntsStatusCode        : String(2);   // 국세청 상태 코드: 01 계속 / 02 휴업 / 03 폐업
  ntsStatusText        : String(20);  // 국세청 상태 이름: 계속사업자 등
  ntsCheckedAt         : Timestamp;   // 국세청 조회 시각

  // ⑥ 처리 결과
  rejectionReason      : String(500); // 마지막 반려 사유
  createdCustomerNo    : String(10);  // 생성된 거래처 번호 — KNA1-KUNNR / BP 번호

  // 아래 두 줄은 "테이블 컬럼"이 아니라 "연결(조인 경로)"입니다.
  attachments          : Composition of many RequestAttachments on attachments.request = $self;
  history              : Association to many ProcessLogs        on history.request     = $self;
}

// ----------------------------------------------------------------------------
//  첨부파일(사업자등록증) — 요청에 "포함된" 자식 (Composition)
//  SAP 비유: GOS(서비스 오브젝트) 첨부 / DMS 문서. 업로드는 7단계에서 확인합니다.
// ----------------------------------------------------------------------------
entity RequestAttachments : cuid, managed {
  request   : Association to CustomerRequests;
  fileName  : String(255);
  mediaType : String(100) @Core.IsMediaType;
  content   : LargeBinary @Core.MediaType: mediaType;
}

// ----------------------------------------------------------------------------
//  처리 이력 — 누가(createdBy)·언제(createdAt)·무엇을(action) 했는지
//  SAP 비유: 변경 문서(CDHDR/CDPOS), MDG CR 처리 로그. 한 번 쓰면 고치지 않습니다.
// ----------------------------------------------------------------------------
entity ProcessLogs : cuid, managed {
  request    : Association to CustomerRequests;
  action     : ProcessAction;
  fromStatus : Association to RequestStatus;
  toStatus   : Association to RequestStatus;
  comment    : String(500); // 반려 사유, 확정 한도 등 메모
}