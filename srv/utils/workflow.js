// ============================================================================
//  srv/utils/workflow.js — 승인 흐름 공통 도우미 (핸들러가 아닌 보조 함수)
//  SAP 비유: MDG 워크플로우의 "상태 전이 + 처리 로그" 부분
// ============================================================================
import cds from '@sap/cds'

/**
 * 요청 1건을 읽고, 지금 상태가 allowed 목록에 있는지 확인합니다.
 * 없으면 404, 상태가 맞지 않으면 409로 요청을 끝냅니다(req.reject).
 */
export async function loadRequest (req, ID, allowed) {
  const { CustomerRequests } = cds.entities('onboarding')
  const r = await SELECT.one.from(CustomerRequests, ID)
  if (!r) return req.reject(404, '요청을 찾을 수 없습니다.')
  if (!allowed.includes(r.status_code)) {
    return req.reject(409, `지금 상태(${r.status_code})에서는 할 수 없는 작업입니다. 가능한 상태: ${allowed.join(', ')}`)
  }
  return r
}

/** 상태를 바꾸고(필드 추가 변경 가능) 처리 이력을 1줄 남깁니다. 누가·언제는 managed가 자동 기록. */
export async function changeStatus (ID, action, fromStatus, toStatus, comment, extra = {}) {
  const { CustomerRequests } = cds.entities('onboarding')
  await UPDATE(CustomerRequests, ID).with({ status_code: toStatus, ...extra })
  await writeLog(ID, action, fromStatus, toStatus, comment)
}

/** 처리 이력(ProcessLogs)에 1줄 추가 */
export async function writeLog (ID, action, fromStatus, toStatus, comment) {
  const { ProcessLogs } = cds.entities('onboarding')
  await INSERT.into(ProcessLogs).entries({
    request_ID: ID, action, fromStatus_code: fromStatus, toStatus_code: toStatus, comment
  })
}

/** 요청자 본인이 검토·승인하지 못하게 막기 (직무 분리, SoD) */
export function checkSegregation (req, r) {
  if (r.createdBy === req.user.id) return req.reject(403, '본인이 요청한 건은 검토·승인할 수 없습니다(직무 분리).')
}