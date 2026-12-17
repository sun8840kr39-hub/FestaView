import { Component } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { authUrl } from '../utils/authNavigation'
import './ErrorState.css'

const messages = {
  404: ['페이지를 찾을 수 없어요', '주소가 변경되었거나 존재하지 않는 페이지입니다. 홈에서 다시 시작해 주세요.'],
  401: ['다시 로그인이 필요해요', '로그인 시간이 만료되었거나 계정 정보를 확인할 수 없습니다. 다시 로그인한 후 이용해 주세요.'],
  403: ['접근할 수 없는 페이지예요', '현재 계정으로 이 자료에 접근할 수 없습니다. 계정을 확인하거나 목록으로 돌아가 주세요.'],
  500: ['잠시 문제가 발생했어요', '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'],
  offline: ['연결 상태를 확인해 주세요', '인터넷 또는 서버에 연결할 수 없습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.'],
  project: ['프로젝트를 열 수 없어요', '삭제되었거나 현재 계정의 목록에 없는 프로젝트입니다. 프로젝트 목록에서 다시 선택해 주세요.'],
  unexpected: ['화면을 표시하지 못했어요', '예상하지 못한 오류가 발생했습니다. 화면을 다시 불러오거나 홈으로 이동해 주세요.'],
}
export default function ErrorState({ kind, error, onRetry, compact = false, onBack, backLabel = '목록으로 돌아가기' }) {
  const navigate = useNavigate()
  const status = error?.status
  const selected = kind || (status === 401 || status === 403 || status === 404 ? status : status >= 500 ? 500 : error?.name === 'TypeError' || (typeof navigator !== 'undefined' && !navigator.onLine) ? 'offline' : 500)
  const [title, description] = messages[selected] || messages[500]
  return <section className={`fv-error-state${compact ? ' compact' : ''}`} role="alert" aria-label={title}>
    <div className="fv-error-symbol" aria-hidden="true">{selected === 404 ? '?' : '!'}</div>
    <span className="fv-error-eyebrow">FestaView · {typeof selected === 'number' ? selected : '이용 안내'}</span>
    <h1>{title}</h1><p>{description}</p>
    <div className="fv-error-actions">
      {selected === 401 ? <button type="button" onClick={() => navigate(authUrl('login'))}>다시 로그인</button> : onRetry && <button type="button" onClick={onRetry}>다시 시도</button>}
      {onBack && <button className="secondary" type="button" onClick={onBack}>{backLabel}</button>}
      <button className="secondary" type="button" onClick={() => navigate('/', { replace: true })}>홈으로 이동</button>
    </div>
  </section>
}
class Boundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <ErrorState kind="unexpected" onRetry={() => window.location.reload()} /> : this.props.children }
}
export function AppErrorBoundary({ children }) {
  const location = useLocation()
  return <Boundary key={location.pathname + location.search}>{children}</Boundary>
}
