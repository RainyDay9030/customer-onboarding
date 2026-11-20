// ============================================================================
//  srv/utils/nts-client.js — 국세청 사업자등록 상태조회 (보조 함수)
//  .env의 NTS_MODE가 real이면 공공데이터포털 API를 실제로 부르고, 아니면 Mock 응답을 씁니다.
//  SAP 비유: MDG 검증 단계에서 외부 서비스(예: 세금번호 확인 서비스)를 호출하는 것
// ============================================================================

// 실제 API 주소 (.env의 NTS_API_URL로 바꿀 수 있음 — 테스트용)
const DEFAULT_URL = 'https://api.odcloud.kr/api/nts-businessman/v1/status'

// Mock 규칙: 아래 번호는 정해진 결과, 나머지는 모두 "계속사업자"
const MOCK = {
  3051234562: { b_stt_cd: '02', b_stt: '휴업자' },
  4112345676: { b_stt_cd: '03', b_stt: '폐업자' },
  5067890125: { b_stt_cd: '', b_stt: '', tax_type: '국세청에 등록되지 않은 사업자등록번호입니다.' }
}

/**
 * 사업자번호 1건의 상태를 조회합니다.
 * 반환: { mode, b_stt_cd: '01'|'02'|'03'|'', b_stt: '계속사업자'|..., tax_type }
 */
export async function checkBusinessStatus (bizRegNo) {
  if (process.env.NTS_MODE !== 'real') {
    return { mode: 'mock', ...(MOCK[bizRegNo] ?? { b_stt_cd: '01', b_stt: '계속사업자' }) }
  }

  const key = process.env.NTS_SERVICE_KEY
  if (!key) throw new Error('.env에 NTS_SERVICE_KEY가 없습니다.')
  const url = `${process.env.NTS_API_URL || DEFAULT_URL}?serviceKey=${encodeURIComponent(key)}`

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ b_no: [bizRegNo] })
  })
  if (!res.ok) throw new Error(`국세청 API가 HTTP ${res.status}를 돌려주었습니다.`)
  const json = await res.json()
  return { mode: 'real', ...json.data?.[0] }
}