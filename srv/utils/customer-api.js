// ============================================================================
//  srv/utils/customer-api.js — dealer-order-atp 고객 API 호출 (보조 함수)
//  package.json의 cds.requires.CustomerApiService 설정(주소)과 .env(아이디·비밀번호)를 씁니다.
//
//  실제 S/4HANA라면 이 파일만 바꾸면 됩니다 → 표준 API "API_BUSINESS_PARTNER"(OData V2)
//    POST /A_BusinessPartner  (깊은 생성 한 번에)
//      BusinessPartnerCategory '2'(조직), OrganizationBPName1 = 상호
//      to_BusinessPartnerRole: FLCU00(FI 고객), FLCU01(고객)
//      to_BusinessPartnerTax : BPTaxType 'KR2'(한국 VAT 등록번호 = 사업자등록번호), BPTaxNumber
//      to_Customer → to_CustomerSalesArea(VKORG/VTWEG/SPART), to_CustomerCompany(BUKRS)
//    여신 한도는 별도 API(API_CRDTMBUSINESSPARTNER, 여신 세그먼트)로 넣습니다.
//    접속 정보는 BTP Destination 서비스에 두고 package.json에는 destination 이름만 적습니다.
// ============================================================================
import cds from '@sap/cds'

const CUSTOMERS = 'CustomerApiService.Customers'

/** 원격 호출 공통: 연결 실패·원격 오류를 알기 쉬운 메시지로 바꿉니다. */
async function call (req, work) {
  try {
    const api = await cds.connect.to('CustomerApiService')
    return await work(api)
  } catch (e) {
    if (e.reason?.code === 'ECONNREFUSED') {
      return req.reject(503, 'dealer-order-atp(포트 4004)에 연결할 수 없습니다. 그 프로젝트의 cds watch가 켜져 있는지 확인하세요.')
    }
    if ([401, 403].includes(e.reason?.status)) {
      return req.reject(502, 'dealer-order-atp 로그인에 실패했습니다. .env의 아이디·비밀번호(onboarding-app / 1234)를 확인하세요.')
    }
    const message = String(e.message).replace('Error during request to remote service: ', '')
    return req.reject(e.reason?.status ?? 502, `dealer-order-atp 오류: ${message}`)
  }
}

/** 사업자번호로 기존 고객 찾기 (없으면 undefined) */
export function findCustomer (req, bizRegNo) {
  return call(req, api => api.run(
    SELECT.one.from(CUSTOMERS).columns('customerNo', 'name').where({ bizRegNo })
  ))
}

/** 승인된 요청으로 고객 생성 → 생성된 고객(customerNo 포함)을 돌려줌 */
export function createCustomer (req, r) {
  return call(req, api => api.run(
    INSERT.into(CUSTOMERS).entries({
      name: r.companyName,                         // KNA1-NAME1
      bizRegNo: r.bizRegNo,                        // KNA1-STCD2
      salesOrg: r.salesOrg,                        // KNVV-VKORG
      distributionChannel: r.distributionChannel,  // KNVV-VTWEG
      division: r.division,                        // KNVV-SPART
      creditLimit: r.approvedCreditLimit,          // 여신 세그먼트 CREDIT_LIMIT
      currency_code: r.currency,
      isBlocked: false
    })
  ))
}