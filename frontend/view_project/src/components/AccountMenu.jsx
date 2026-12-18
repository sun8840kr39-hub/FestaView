import { createPortal } from 'react-dom'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth, logout, updateProfile } from '../services/auth'
import './AccountMenu.css'
import { getPlanLabel } from '../services/planAccess'


function planLabel(user) {
  return getPlanLabel(user)
}
function planBadge(user) {
  const plan = String(user?.plan_type || '').toUpperCase()
  if (plan === 'PROJECT' || (plan === 'PRO' && String(user?.subscription_mode || '').toUpperCase() === 'SINGLE')) return 'Project'
  return ({ FREE: 'Free', PRO: 'Pro', ENTERPRISE: 'Enterprise' })[plan] || '플랜 확인 필요'
}
export default function AccountMenu({ sidebar = false }) {
  const { user } = useAuth()
  const [openAt, setOpen] = useState(null)
  const root = useRef(null)
  const trigger = useRef(null)
  const popover = useRef(null)
  const [position, setPosition] = useState({ left: 0, top: 0 })
  const location = useLocation()
  const navigate = useNavigate()
  const currentKey = location.key + ':' + user?.user_id
  const open = openAt === currentKey
  useEffect(() => {
    if (!open) return
    const outside = e => { if (!root.current?.contains(e.target) && !popover.current?.contains(e.target)) setOpen(false) }
    const escape = e => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside); document.removeEventListener('keydown', escape) }
  }, [open])
  useLayoutEffect(() => {
    if (!open) return
    const anchor = trigger.current?.closest(sidebar ? '.sidebar' : 'header')
    const update = () => {
      const edge = anchor?.getBoundingClientRect()
      const button = trigger.current?.getBoundingClientRect()
      const box = popover.current?.getBoundingClientRect()
      if (!edge || !button || !box) return
      setPosition({
        left: Math.max(8, Math.min(sidebar ? edge.right + 8 : button.right - box.width, window.innerWidth - box.width - 8)),
        top: Math.max(8, Math.min(sidebar ? button.bottom - box.height : edge.bottom + 8, window.innerHeight - box.height - 8)),
      })
    }
    update()
    const observer = new ResizeObserver(update)
    if (anchor) observer.observe(anchor)
    if (popover.current) observer.observe(popover.current)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => { observer.disconnect(); window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true) }
  }, [open, sidebar])
  if (!user) return null
  const go = screen => { setOpen(false); navigate('/?screen=' + screen) }
  const menu = <section ref={popover} className={`fv-account-popover fv-account-popover-portal${sidebar ? ' fv-account-popover-side' : ''}`} style={position} aria-label="내 계정 메뉴">
      <div className="fv-account-identity"><strong>{user.name || '사용자'}님 <span className="fv-plan-badge fv-plan-badge-compact" title={planLabel(user)} aria-label={`현재 이용 플랜: ${planLabel(user)}`}>{planBadge(user)}</span></strong><span>{user.org_name || '개인 계정'}</span><span>{user.email || '이메일 정보 없음'}</span></div>
      <button type="button" onClick={() => go('SCR_ACCOUNT')}>내 계정 정보 <span>↗</span></button>
      <button type="button" onClick={() => go('SCR_08')}>이용 플랜 알아보기 <span>→</span></button>
      <button type="button" onClick={() => { setOpen(false); navigate('/', { replace: true }); logout() }}>로그아웃</button>
    </section>
  return <div ref={root} className={`fv-account ${sidebar ? 'fv-account-sidebar' : ''}`}>
    <button ref={trigger} type="button" className={sidebar ? 'sidebar-account fv-account-trigger' : 'fv-account-trigger'} onClick={() => setOpen(v => v === currentKey ? null : currentKey)} aria-expanded={open} aria-label="내 계정 정보 열기">
      {sidebar && <span className="account-avatar">{Array.from(user.name || '사용자')[0]}</span>}
      <span className={sidebar ? 'sidebar-label' : ''}><strong>{user.name || '사용자'}님</strong>{sidebar && <small>{user.org_name || '로그인 계정'}</small>}</span>
      {!sidebar && <span className="fv-plan-badge fv-plan-badge-compact" aria-label={`현재 이용 플랜: ${planLabel(user)}`} title={planLabel(user)}>{planBadge(user)}</span>}
    </button>
    {open && createPortal(menu, document.body)}
  </div>
}
export function AccountPage() {
  const { user, status } = useAuth()
  const navigate = useNavigate()
  if (status === 'checking') return <main className="fv-account-page"><p role="status">계정 정보를 확인하고 있어요.</p></main>
  if (!user) return <main className="fv-account-page"><h1>로그인이 필요해요.</h1><button onClick={() => navigate('/auth/login?next=' + encodeURIComponent('/?screen=SCR_ACCOUNT'))}>로그인</button></main>
  return <ProfileEditor key={user.user_id} user={user} onPlans={() => navigate('/?screen=SCR_08')} />
}
function ProfileEditor({ user, onPlans }) {
  const [editing, setEditing] = useState(false)
  const [values, setValues] = useState({ name: user.name || '', org_name: user.org_name || '' })
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(null)
  useEffect(() => {
    if (notice?.type !== 'success') return
    const timer = setTimeout(() => setNotice(null), 3500)
    return () => clearTimeout(timer)
  }, [notice])
  const begin = () => { setValues({ name: user.name || '', org_name: user.org_name || '' }); setNotice(null); setEditing(true) }
  const save = async event => {
    event.preventDefault()
    if (saving) return
    if (!values.name.trim()) { setNotice({ type: 'error', text: '이름을 입력해 주세요.' }); return }
    setSaving(true); setNotice(null)
    try {
      await updateProfile(values)
      setEditing(false)
      setNotice({ type: 'success', text: '계정 정보를 저장했어요.' })
    } catch (error) {
      setNotice({ type: 'error', text: error.message + ' 입력 내용은 유지되어 있어요. 다시 저장해 주세요.' })
    } finally { setSaving(false) }
  }
  return <main className="fv-account-page"><p className="fv-account-eyebrow">MY ACCOUNT</p><h1>내 계정 정보</h1><p>현재 계정과 이용 플랜을 확인하세요.</p><section className="fv-account-card">
    <div className="fv-profile-heading"><h2>{user.name || '사용자'}님 <span className="fv-plan-badge fv-plan-badge-compact" title={planLabel(user)} aria-label={`현재 이용 플랜: ${planLabel(user)}`}>{planBadge(user)}</span></h2>{!editing && <button className="fv-profile-edit" type="button" onClick={begin}>정보 수정</button>}</div>
    {notice && <p className={`fv-profile-notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>{notice.text}</p>}
    {editing ? <form onSubmit={save}>
      <label className="fv-profile-field">이름 <span>필수 · 최대 50자</span><input autoFocus required maxLength={50} value={values.name} disabled={saving} onChange={e => setValues(v => ({ ...v, name: e.target.value }))} autoComplete="name" /></label>
      <label className="fv-profile-field">소속 <span>선택 · 최대 100자</span><input maxLength={100} value={values.org_name} disabled={saving} onChange={e => setValues(v => ({ ...v, org_name: e.target.value }))} autoComplete="organization" placeholder="소속 기관 또는 회사명" /></label>
      <p className="fv-profile-help">이메일과 이용 플랜은 이 화면에서 변경할 수 없어요.</p>
      <div className="fv-profile-actions"><button type="button" disabled={saving} onClick={() => { setEditing(false); setNotice(null) }}>취소</button><button type="submit" disabled={saving} aria-busy={saving}>{saving ? '저장 중…' : notice?.type === 'error' ? '다시 저장' : '변경 사항 저장'}</button></div>
    </form> : <dl><dt>이메일</dt><dd>{user.email || '이메일 정보 없음'}</dd><dt>소속</dt><dd>{user.org_name || '등록된 소속 없음'}</dd><dt>현재 이용 플랜</dt><dd>{planLabel(user)}</dd></dl>}
    {!editing && <button type="button" onClick={onPlans}>이용 플랜 알아보기 →</button>}
  </section></main>
}
