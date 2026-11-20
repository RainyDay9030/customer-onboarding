// ============================================================================
//  srv/utils/biz-reg-no.js — 사업자등록번호 도우미 (핸들러가 아닌 "보조 함수" 모음)
//  SAP 비유: 국가별 세금번호 형식 검사(트랜잭션 OY17의 국가별 검사 규칙)와 같은 역할
// ============================================================================

// 체크디지트 계산에 쓰는 가중치 (앞 9자리에 차례로 곱함)
const WEIGHTS = [1, 3, 7, 1, 3, 7, 1, 3, 5]

/** "123-45-67890", " 1234567890 " → "1234567890" (하이픈·공백 제거) */
export function normalize (value) {
  return String(value ?? '').replace(/[-\s]/g, '')
}

/** 숫자 10자리인가? */
export function isValidFormat (no) {
  return /^\d{10}$/.test(no)
}

/** 마지막 자리(체크디지트)가 앞 9자리로 계산한 값과 같은가? */
export function isValidCheckDigit (no) {
  if (!isValidFormat(no)) return false
  const d = no.split('').map(Number)
  let sum = 0
  for (let i = 0; i < 9; i++) sum += d[i] * WEIGHTS[i]
  sum += Math.floor((d[8] * 5) / 10)
  return (10 - (sum % 10)) % 10 === d[9]
}

/** "1234567891" → "123-45-67891" (화면·메시지 표시용) */
export function format (no) {
  return `${no.slice(0, 3)}-${no.slice(3, 5)}-${no.slice(5)}`
}