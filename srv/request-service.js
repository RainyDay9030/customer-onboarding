// ============================================================================
//  srv/request-service.js — RequestService(영업사원)의 로직
//  파일 이름이 srv/request-service.cds와 같아야 CAP가 자동으로 연결합니다.
//  SAP 비유: MDG 변경 요청을 저장할 때 도는 검증 규칙(BRF+) + 요청 제출 + 외부 검증(국세청)
// ============================================================================
import cds from '@sap/cds'
import { normalize, isValidFormat, isValidCheckDigit, format } from './utils/biz-reg-no.js'
import { loadRequest, changeStatus, writeLog } from './utils/workflow.js'
import { checkBusinessStatus } from './utils/nts-client.js'
import { findCustomer } from './utils/customer-api.js'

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

// 첨부로 허용하는 파일 형식 (사업자등록증 스캔본)
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png']

export default class RequestService extends cds.ApplicationService {
  init () {
    const { CustomerRequests, RequestAttachments } = this.entities
    const db = cds.entities('onboarding')

    // ① 수정(EDIT)·삭제(DELETE)는 아직 제출 전(NEW)이거나 반려된(REJECTED) 요청만
    this.before(['EDIT', 'DELETE'], CustomerRequests, async req => {
      const ID = req.params[0]?.ID ?? req.params[0]
      await loadRequest(req, ID, ['NEW', 'REJECTED'])
    })

    // ② 저장(SAVE = Draft 활성화) 때 자동 검증. 처음 저장이면 요청 번호를 매기고 이력을 남깁니다.
    //    참고: 임시 저장(POST/PATCH) 중에는 CAP 기본 검사(길이·타입)만 돕니다.
    this.before('SAVE', CustomerRequests, async req => {
      await this.validate(req, db, req.data)
      if (req.errors) return
      if (!req.data.requestNo) {
        req.data.requestNo = await this.nextRequestNo(db)
        await writeLog(req.data.ID, 'CREATE', null, 'NEW')
      }
      // 첨부 원본을 저장 직전에 읽어 둡니다 → 아래 after('SAVE')에서 사용 (7단계 우회책)
      req.files = await this.readDraftFiles(RequestAttachments, req.data.ID)
    })

    // 7단계 우회책: CAP 10.2 + SQLite에서 Draft를 저장(활성화)할 때 첨부 파일 끝 1~2바이트가
    // 잘리는 현상을 검증 중 확인했습니다. 저장 직후 읽어 둔 원본으로 다시 덮어써서 바로잡습니다.
    this.after('SAVE', CustomerRequests, async (_, req) => {
      for (const f of req.files ?? []) {
        await UPDATE(db.RequestAttachments, f.ID).with({ content: f.content })
      }
    })

    // ③ 첨부파일: PDF·JPG·PNG만 허용 (7단계)
    //    첨부 행을 만들 때(NEW)와 파일을 올릴 때(UPDATE: PUT .../content) 모두 형식을 검사합니다.
    //    Fiori 화면은 빈 행을 먼저 만들고 나중에 파일을 올리므로, 형식이 아직 없으면 통과시킵니다.
    this.before(['NEW', 'UPDATE'], RequestAttachments.drafts, req => {
      const type = req.data.mediaType
      if (type && !ALLOWED_TYPES.includes(type)) {
        return req.reject(400, `첨부는 PDF·JPG·PNG만 가능합니다. (받은 형식: ${type})`, 'mediaType')
      }
    })

    // ④ 제출(submit) — 자동 검증 + 기존 거래처 중복 + 국세청 상태 확인 후 여신 검토로. 반려 건이면 재제출(RESUBMIT)
    this.on('submit', CustomerRequests, async req => {
      const { ID } = req.params[0]
      const r = await loadRequest(req, ID, ['NEW', 'REJECTED'])
      const editing = await SELECT.one.from(CustomerRequests.drafts).columns('ID').where({ ID })
      if (editing) return req.reject(409, '수정 중인 임시 저장본이 있습니다. 먼저 저장한 뒤 제출하세요.')

      await this.validate(req, db, r)
      if (req.errors) return req.reject(400, '자동 검증을 통과하지 못했습니다. 위 메시지를 확인하세요.')

      // 기존 거래처(dealer-order-atp 고객 마스터)와 중복인지 확인
      const existing = await findCustomer(req, r.bizRegNo)
      if (existing) {
        return req.reject(409, `이미 거래처로 등록된 사업자번호입니다: 고객번호 ${existing.customerNo} ${existing.name}`)
      }

      // 국세청 상태조회: 계속사업자(01)만 통과. 휴업(02)·폐업(03)·미등록은 제출 불가
      let nts
      try {
        nts = await checkBusinessStatus(r.bizRegNo)
      } catch (e) {
        return req.reject(503, `국세청 상태조회에 실패했습니다: ${e.message}`)
      }
      if (nts.b_stt_cd !== '01') {
        return req.reject(400, `국세청 조회 결과 '${nts.b_stt || nts.tax_type}' 상태라 제출할 수 없습니다. (${format(r.bizRegNo)}, ${nts.mode})`)
      }

      const action = r.status_code === 'REJECTED' ? 'RESUBMIT' : 'SUBMIT'
      await changeStatus(ID, action, r.status_code, 'CREDIT_REVIEW', `국세청: ${nts.b_stt} (${nts.mode})`, {
        rejectionReason: null,
        approvedCreditLimit: null,
        ntsStatusCode: nts.b_stt_cd,
        ntsStatusText: nts.b_stt,
        ntsCheckedAt: new Date().toISOString()
      })
      return SELECT.one.from(db.CustomerRequests, ID)
    })

    return super.init()
  }

  /** 자동 검증: 필수값 → 사업자번호 형식·체크디지트 → 희망 한도 → 중복 */
  async validate (req, db, d) {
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

  /** Draft 첨부들의 파일 내용을 Buffer로 읽기 */
  async readDraftFiles (RequestAttachments, requestID) {
    const rows = await SELECT.from(RequestAttachments.drafts).columns('ID', 'content').where({ request_ID: requestID })
    const files = []
    for (const row of rows) {
      if (!row.content) continue
      const chunks = []
      for await (const chunk of row.content) chunks.push(chunk)
      const content = Buffer.concat(chunks)
      if (content.length > 0) files.push({ ID: row.ID, content }) // 수정(EDIT) 때는 원본이 Draft로 복사되지 않아 비어 있음 → 건너뜀
    }
    return files
  }

  /** 요청 번호 채번: REQ-0005 다음은 REQ-0006 (SAP의 번호 범위 SNRO에 해당) */
  async nextRequestNo (db) {
    const last = await SELECT.one.from(db.CustomerRequests).columns('max(requestNo) as maxNo')
    const n = last?.maxNo ? Number(last.maxNo.slice(4)) + 1 : 1
    return `REQ-${String(n).padStart(4, '0')}`
  }
}