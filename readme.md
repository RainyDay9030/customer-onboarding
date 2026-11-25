# 신규 거래처 등록 요청·승인 시스템 (SAP BTP CAP 확장 앱)

S/4HANA를 고치지 않고(클린 코어) BTP에서 돌아가는 **거래처(BP) 등록 요청·승인 앱**입니다.
SAP MDG의 변경 요청(Change Request) 흐름을 작게 구현했고, 최종 승인 시 별도 시스템(dealer-order-atp, S/4 역할)의
고객 마스터에 API로 실제 고객이 생성됩니다.

## 업무 흐름

    영업사원: 요청 작성(임시 저장) → 저장 → 제출
        │  자동 검증: 필수값 · 사업자번호 체크디지트 · 중복(요청/기존 거래처) · 국세청 상태
        ▼
    여신 담당: 여신한도 확정 또는 반려(사유 필수) ──┐
        ▼                                        │ 반려 → 영업사원 수정 후 재제출
    마스터 담당: 최종 승인 또는 반려 ───────────┘
        ▼
    dealer-order-atp 고객 API 호출 → 고객번호(1000500…) 생성
    모든 단계: 처리 이력(누가·언제·무엇을) 자동 기록

## 아키텍처

    [Fiori 앱 3개: 요청 / 여신 검토 / 최종 승인]
            │ OData V4
    [customer-onboarding  CAP Node.js  :4005]
      ├ RequestService (SalesRep, Draft)   ├ CreditService (CreditAnalyst)
      ├ MasterDataService (MasterDataSteward) └ MonitorService (조회)
      ├ SQLite(개발) — CustomerRequests / RequestAttachments / ProcessLogs / RequestStatus
      ├── HTTPS ──▶ 국세청 사업자 상태조회 API (data.go.kr, Mock 전환 가능)
      └── OData ──▶ [dealer-order-atp  CAP  :4004]  CustomerApiService (기술 사용자)

## SAP 매핑

| 이 앱 | SAP |
| --- | --- |
| CustomerRequests (요청) | MDG 변경 요청 + 스테이징 데이터 |
| companyName, bizRegNo, representative, 주소 | BUT000/KNA1(NAME1, STCD2, J_1KFREPRE), ADRC, BP 세금번호(DFKKBPTAXNUM, KR2) |
| companyCode | KNB1 (BP 역할 FLCU00) |
| salesOrg / distributionChannel / division | KNVV VKORG/VTWEG/SPART (BP 역할 FLCU01) |
| requested/approvedCreditLimit | 여신 세그먼트 UKMBP_CMS_SGM (BP 역할 UKM000) |
| status (NEW→CREDIT_REVIEW→MASTER_REVIEW→COMPLETED/REJECTED) | MDG CR 상태·워크플로 단계 |
| ProcessLogs | 워크플로 로그(SWI1), 변경 문서(CDHDR/CDPOS) |
| 자동 검증 | MDG 검증 규칙(BRF+), 중복 검사 |
| 역할 SalesRep / CreditAnalyst / MasterDataSteward | PFCG 역할, 직무 분리(SoD) |
| dealer-order-atp CustomerApiService | API_BUSINESS_PARTNER + 통신 사용자(SAP_COM_0008) |

## 실행 방법

    # 터미널 1
    cd dealer-order-atp && cds watch          # 4004
    # 터미널 2
    cd customer-onboarding && npm install
    cp .env.example .env                     # 비밀번호 1234 입력
    cds watch                                # 4005 → http://localhost:4005

목업 사용자(비밀번호 1234): sales1·sales2(영업), credit1(여신), master1(마스터), guest(역할 없음)

## 테스트 결과

- test/step2~7.http — 요청 61개를 서버 재시작 후 순서대로 실행, 전부 예상 상태 코드와 일치
  (권한 401/403/404, 검증 400/409, 상태 전이 409, 국세청 Mock 휴업 차단, 기존 거래처 중복 409, 고객 1000500·1000600 생성)
- 첨부 업로드→다운로드 바이트 일치 (604 / 2000 / 2001 / 2002 / 70000 바이트)
- Fiori 3개 앱에서 생성 → 제출 → 여신 확정 → 최종 승인까지 화면 확인

## 단순화한 부분

- 판매 영역·회사코드 1개만, 주소는 문자열 한 줄(주소 검증 없음)
- 개발용 메모리 SQLite, 목업 인증(운영은 XSUAA/IAS)
- 첨부는 DB 저장(운영은 Object Store + 악성코드 검사), 첨부 필수 검사 없음
- 승인 흐름은 코드로 구현(운영은 SAP Build Process Automation 워크플로우 고려)
- 오류 시 보상 처리 없음: 고객 생성 후 요청 상태 변경이 실패하는 경우는 다루지 않음

## 실제 S/4HANA 연동 방법

1. SAP Business Accelerator Hub에서 API_BUSINESS_PARTNER의 EDMX를 받아 `cds import`
2. `srv/utils/customer-api.js`의 생성 호출을 A_BusinessPartner 깊은 생성으로 변경
   (역할 FLCU00·FLCU01, 세금번호 KR2, to_CustomerSalesArea, to_CustomerCompany)
3. 여신한도는 API_CRDTMBUSINESSPARTNER로 여신 세그먼트에 저장
4. 접속 정보는 BTP Destination(통신 배치의 사용자)으로, package.json에는 destination 이름만