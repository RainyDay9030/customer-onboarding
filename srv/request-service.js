// ============================================================================
//  srv/request-service.js — RequestService(영업사원)의 로직
//  파일 이름이 srv/request-service.cds와 같아야 CAP가 자동으로 연결합니다.
//  SAP 비유: MDG 변경 요청을 저장할 때 도는 검증 규칙(BRF+)
// ============================================================================
import cds from '@sap/cds'
import { normalize, isValidFormat, isValidCheckDigit, format } from './utils/biz-reg-no.js'

// 필수 입력 필드와 오류 메시지에 쓸 이름(조사 포함)
const REQUIRED = {
  companyName: '상호를',
  bizRegNo: '사업자등록번호를',
  representative: '대표자명을',
  address: '주소를',
  salesOrg: '영업조직을',
  distributionChannel: '유통경로를',
  division: '제품군을',
  requestedCreditLimit: '희망 여신한도를'
}

export default class RequestService extends cds.ApplicationService {
  init () {
    const { CustomerRequests } = this.entities
    const db = cds.entities('onboarding')

    // 저장(SAVE = Draft 활성화) 때 자동 검증 — 하나라도 틀리면 저장되지 않습니다.
    // 참고: 임시 저장(POST/PATCH) 중에는 CAP 기본 검사(길이·타입)만 돕니다.
    this.before('SAVE', CustomerRequests, req => this.validate(req, db))

    return super.init()
  }

  /** 자동 검증: 필수값 → 사업자번호 형식·체크디지트 → 희망 한도 → 중복 */
  async validate (req, db) {
    const d = req.data

    // 1) 필수값
    for (const [field, label] of Object.entries(REQUIRED)) {
      if (d[field] === null || d[field] === undefined || d[field] === '') {
        req.error({ status: 400, message: `${label} 입력하세요.`, target: field })
      }
    }

    // 2) 사업자등록번호 형식·체크디지트
    if (d.bizRegNo) {
      d.bizRegNo = normalize(d.bizRegNo)
      if (!isValidFormat(d.bizRegNo)) {
        req.error({ status: 400, message: '사업자등록번호는 숫자 10자리여야 합니다.', target: 'bizRegNo' })
      } else if (!isValidCheckDigit(d.bizRegNo)) {
        req.error({ status: 400, message: `사업자등록번호 ${format(d.bizRegNo)}의 체크디지트가 맞지 않습니다. 번호를 다시 확인하세요.`, target: 'bizRegNo' })
      }
    }

    // 3) 희망 여신한도는 0보다 커야 함
    if (d.requestedCreditLimit !== null && d.requestedCreditLimit !== undefined && Number(d.requestedCreditLimit) <= 0) {
      req.error({ status: 400, message: '희망 여신한도는 0보다 커야 합니다.', target: 'requestedCreditLimit' })
    }

    // 4) 중복: 같은 사업자번호로 진행 중이거나 이미 생성된 요청이 있는지 (반려 건은 제외)
    if (d.bizRegNo && isValidCheckDigit(d.bizRegNo)) {
      const dup = await SELECT.one.from(db.CustomerRequests)
        .columns('requestNo', 'companyName', 'status_code')
        .where({ bizRegNo: d.bizRegNo, ID: { '!=': d.ID }, status_code: { '!=': 'REJECTED' } })
      if (dup) {
        req.error({ status: 409, message: `이미 등록 요청된 사업자번호입니다: ${dup.requestNo} ${dup.companyName} (상태 ${dup.status_code})`, target: 'bizRegNo' })
      }
    }
  }
}