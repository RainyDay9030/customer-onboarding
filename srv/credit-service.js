// ============================================================================
//  srv/credit-service.js — CreditService(여신 담당)의 로직
//  SAP 비유: UKM_BP에서 여신 세그먼트의 한도(CREDIT_LIMIT)를 정하는 일
// ============================================================================
import cds from '@sap/cds'
import { loadRequest, changeStatus, checkSegregation } from './utils/workflow.js'

export default class CreditService extends cds.ApplicationService {
  init () {
    const { CustomerRequests } = this.entities
    const db = cds.entities('onboarding')

    // 여신한도 확정 → MASTER_REVIEW
    this.on('approveCredit', CustomerRequests, async req => {
      const [{ ID }] = req.params
      const { approvedCreditLimit, comment } = req.data
      const r = await loadRequest(req, ID, ['CREDIT_REVIEW'])
      checkSegregation(req, r)
      if (Number(approvedCreditLimit) <= 0) return req.reject(400, '확정 여신한도는 0보다 커야 합니다.')

      const note = `확정 한도 ${Number(approvedCreditLimit).toLocaleString('ko-KR')}원` + (comment ? ` - ${comment}` : '')
      await changeStatus(ID, 'CREDIT_APPROVE', r.status_code, 'MASTER_REVIEW', note, { approvedCreditLimit })
      return SELECT.one.from(db.CustomerRequests, ID)
    })

    // 반려 → REJECTED (사유 필수)
    this.on('rejectCredit', CustomerRequests, async req => {
      const [{ ID }] = req.params
      const reason = req.data.reason?.trim()
      if (!reason) return req.reject(400, '반려 사유를 입력하세요.')
      const r = await loadRequest(req, ID, ['CREDIT_REVIEW'])
      checkSegregation(req, r)

      await changeStatus(ID, 'CREDIT_REJECT', r.status_code, 'REJECTED', reason, { rejectionReason: reason })
      return SELECT.one.from(db.CustomerRequests, ID)
    })

    return super.init()
  }
}