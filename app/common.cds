// ============================================================================
//  app/common.cds — 세 앱이 함께 쓰는 화면 정의: 필드 이름(라벨), 목록 열, 상세 화면 구역
//  SAP 비유: 데이터 엘리먼트의 "필드 레이블" + 화면 레이아웃(Fiori Elements가 이걸 보고 화면을 그림)
// ============================================================================
using { onboarding as db } from '../db/schema';

annotate db.CustomerRequests with {
  ID                   @UI.Hidden;
  requestNo            @title: '요청 번호';
  status               @title: '상태'  @Common: { Text: status.name, TextArrangement: #TextOnly };
  companyName          @title: '상호';
  bizRegNo             @title: '사업자등록번호';
  representative       @title: '대표자명';
  businessType         @title: '업태';
  businessItem         @title: '종목';
  postalCode           @title: '우편번호';
  address              @title: '주소';
  addressDetail        @title: '상세 주소';
  country              @title: '국가';
  phone                @title: '대표 전화';
  companyCode          @title: '회사코드';
  salesOrg             @title: '영업조직';
  distributionChannel  @title: '유통경로';
  division             @title: '제품군';
  requestedCreditLimit @title: '희망 여신한도'  @Measures.ISOCurrency: currency;
  approvedCreditLimit  @title: '확정 여신한도'  @Measures.ISOCurrency: currency;
  currency             @title: '통화';
  ntsStatusCode        @title: '국세청 상태 코드';
  ntsStatusText        @title: '국세청 상태';
  ntsCheckedAt         @title: '국세청 조회 시각';
  rejectionReason      @title: '반려 사유'  @UI.MultiLineText;
  createdCustomerNo    @title: '생성된 고객번호';
  createdAt            @title: '요청일시';
  createdBy            @title: '요청자';
  modifiedAt           @title: '변경일시';
  modifiedBy           @title: '변경자';
};

annotate db.RequestAttachments with {
  ID        @UI.Hidden;
  fileName  @title: '파일 이름';
  mediaType @title: '파일 형식';
  content   @title: '파일'  @Core.ContentDisposition.Filename: fileName;
};

annotate db.ProcessLogs with {
  ID         @UI.Hidden;
  action     @title: '처리';
  fromStatus @title: '이전 상태';
  toStatus   @title: '다음 상태';
  comment    @title: '메모';
  createdBy  @title: '처리자';
  createdAt  @title: '처리일시';
};

annotate db.RequestStatus with {
  code @title: '상태 코드';
  name @title: '상태';
};

// 처리 이력 표 (세 앱 공통)
annotate db.ProcessLogs with @(UI.LineItem: [
  { Value: createdAt },
  { Value: action },
  { Value: fromStatus_code, Label: '이전 상태' },
  { Value: toStatus_code, Label: '다음 상태' },
  { Value: createdBy },
  { Value: comment }
], UI.PresentationVariant: { SortOrder: [{ Property: createdAt, Descending: false }] });

// 첨부 표 (세 앱 공통)
annotate db.RequestAttachments with @(UI.LineItem: [
  { Value: fileName },
  { Value: mediaType },
  { Value: content },
  { Value: createdBy, Label: '올린 사람' }
]);

// ── 거래처 요청: 목록·상세 화면 (세 앱 공통) ────────────────────────────────
annotate db.CustomerRequests with @(
  UI.HeaderInfo      : {
    TypeName      : '거래처 등록 요청',
    TypeNamePlural: '거래처 등록 요청',
    Title         : { Value: companyName },
    Description   : { Value: requestNo }
  },
  UI.SelectionFields : [ status_code, companyName, bizRegNo ],
  UI.LineItem        : [
    { Value: requestNo },
    { Value: companyName },
    { Value: bizRegNo },
    { Value: status_code, Criticality: status.criticality },
    { Value: requestedCreditLimit },
    { Value: approvedCreditLimit },
    { Value: createdBy },
    { Value: modifiedAt }
  ],
  UI.PresentationVariant : { SortOrder: [{ Property: requestNo, Descending: true }], Visualizations: ['@UI.LineItem'] },
  UI.HeaderFacets    : [{ $Type: 'UI.ReferenceFacet', Target: '@UI.FieldGroup#Progress', Label: '진행 상태' }],
  UI.FieldGroup #Progress: { Data: [
    { Value: status_code, Criticality: status.criticality },
    { Value: createdCustomerNo },
    { Value: rejectionReason }
  ]},
  UI.Facets          : [
    { $Type: 'UI.ReferenceFacet', ID: 'General',     Label: '① 일반 데이터 (KNA1)',               Target: '@UI.FieldGroup#General' },
    { $Type: 'UI.ReferenceFacet', ID: 'Address',     Label: '주소 (ADRC)',                         Target: '@UI.FieldGroup#Address' },
    { $Type: 'UI.ReferenceFacet', ID: 'Sales',       Label: '② 회사코드 · ③ 판매 영역 (KNB1·KNVV)', Target: '@UI.FieldGroup#Sales' },
    { $Type: 'UI.ReferenceFacet', ID: 'Credit',      Label: '④ 여신 (여신 세그먼트)',              Target: '@UI.FieldGroup#Credit' },
    { $Type: 'UI.ReferenceFacet', ID: 'Check',       Label: '⑤ 자동 검증 결과',                    Target: '@UI.FieldGroup#Check' },
    { $Type: 'UI.ReferenceFacet', ID: 'Attachments', Label: '첨부 (사업자등록증)',                 Target: 'attachments/@UI.LineItem' },
    { $Type: 'UI.ReferenceFacet', ID: 'History',     Label: '처리 이력',                           Target: 'history/@UI.LineItem' }
  ],
  UI.FieldGroup #General: { Data: [
    { Value: companyName }, { Value: bizRegNo }, { Value: representative },
    { Value: businessType }, { Value: businessItem }, { Value: phone }
  ]},
  UI.FieldGroup #Address: { Data: [
    { Value: postalCode }, { Value: address }, { Value: addressDetail }, { Value: country }
  ]},
  UI.FieldGroup #Sales: { Data: [
    { Value: companyCode }, { Value: salesOrg }, { Value: distributionChannel }, { Value: division }
  ]},
  UI.FieldGroup #Credit: { Data: [
    { Value: requestedCreditLimit }, { Value: approvedCreditLimit }
  ]},
  UI.FieldGroup #Check: { Data: [
    { Value: ntsStatusText }, { Value: ntsCheckedAt }, { Value: createdAt }, { Value: createdBy }
  ]}
);