// ============================================================================
//  srv/master-service.js — MasterDataService(마스터 담당)의 로직
//  SAP 비유: MDG 최종 승인 → 변경 요청 "활성화"(BP 생성)
//  4단계: 상태만 COMPLETED로 바꿉니다. 6단계에서 dealer-order-atp에 실제 생성하도록 바꿉니다.
// ============================================================================
import cds from '@sap/cds'
import { loadRequest, changeStatus, checkSegregation } from './utils/workflow.js'

export default class MasterDataService extends cds.ApplicationService {
  init () {
    const { CustomerRequests } = this.entities
    const db = cds.entities('onboarding')

    // 최종 승인 → COMPLETED
    this.on('approveMaster', CustomerRequests, async req => {
      const [{ ID }] = req.params
      const r = await loadRequest(req, ID, ['MASTER_REVIEW'])
      checkSegregation(req, r)

      await changeStatus(ID, 'MASTER_APPROVE', r.status_code, 'COMPLETED', '최종 승인 (거래처 생성 연동은 6단계)')
      return SELECT.one.from(db.CustomerRequests, ID)
    })

    // 반려 → REJECTED (사유 필수)
    this.on('rejectMaster', CustomerRequests, async req => {
      const [{ ID }] = req.params
      const reason = req.data.reason?.trim()
      if (!reason) return req.reject(400, '반려 사유를 입력하세요.')
      const r = await loadRequest(req, ID, ['MASTER_REVIEW'])
      checkSegregation(req, r)

      await changeStatus(ID, 'MASTER_REJECT', r.status_code, 'REJECTED', reason, { rejectionReason: reason })
      return SELECT.one.from(db.CustomerRequests, ID)
    })

    return super.init()
  }
}