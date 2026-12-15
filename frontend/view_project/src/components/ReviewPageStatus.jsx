import { useAuth } from '../services/auth'
import './ReviewPageStatus.css'
export default function ReviewPageStatus({ total = 0, page = 1, pageSize = 10, shown = 0, limited = false }) {
  const { user } = useAuth()
  const plan = String(user?.plan_type || '').toUpperCase()
  const planName = { PROJECT: '프로젝트 이용', PRO: '정기 구독', ENTERPRISE: '기업 맞춤' }[plan]
  const accessible = limited ? Math.min(total, 10) : total
  const pages = Math.ceil(accessible / pageSize)
  const current = pages ? Math.min(Math.max(page, 1), pages) : 0
  const start = shown && current ? (current - 1) * pageSize + 1 : 0
  const end = shown ? start + shown - 1 : 0
  return <div className="fv-review-page-status" role="status">
    <p><strong>전체 {total.toLocaleString()}문장</strong><span> · {current}/{pages}페이지</span></p>
    <p className="fv-review-page-detail">{shown ? `${start}–${end}번째 문장 · 페이지당 ${pageSize}문장` : '조건에 맞는 후기가 없습니다.'}</p>
    {!limited && total > 10 && planName && <p className="fv-review-plan-note">{planName} 플랜 이용 중 · 첫 10문장 이후의 후기도 다음 페이지에서 계속 볼 수 있어요.</p>}
    {limited && total > 10 && <p className="fv-review-access-note">현재 열람 범위: 첫 10문장 · 더 보려면 이용 범위를 확장해 주세요.</p>}
  </div>
}
