// ============================================================================
//  srv/master-service.js — MasterDataService(마스터 담당)의 로직
//  SAP 비유: MDG 최종 승인 → 변경 요청 "활성화"(BP 생성)
//  6단계: 승인하면 dealer-order-atp의 고객 API를 불러 실제 고객을 만들고 고객번호를 받아 둡니다.
// ============================================================================
import cds from '@sap/cds'
import { loadRequest, changeStatus, checkSegregation } from './utils/workflow.js'
import { createCustomer } from './utils/customer-api.js'

export default class MasterDataService extends cds.ApplicationService {
  init () {
    const { CustomerRequests } = this.entities
    const db = cds.entities('onboarding')

    // 최종 승인 → dealer-order-atp에 고객 생성 → COMPLETED
    this.on('approveMaster', CustomerRequests, async req => {
      const [{ ID }] = req.params
      const r = await loadRequest(req, ID, ['MASTER_REVIEW'])
      checkSegregation(req, r)

      const customer = await createCustomer(req, r)
      await changeStatus(ID, 'MASTER_APPROVE', r.status_code, 'COMPLETED',
        `거래처 ${customer.customerNo} 생성 (dealer-order-atp)`, { createdCustomerNo: customer.customerNo })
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