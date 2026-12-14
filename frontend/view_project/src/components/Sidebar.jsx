import { useAnalysisCriteria } from './AnalysisCriteria'
import { useNavigate } from 'react-router'
import AppLink from '../utils/AppLink'
import { authUrl } from '../utils/authNavigation'
import { useAuth } from '../services/auth'
import { useWorkspaceAccess } from '../services/WorkspaceAccess'
import React from 'react'
import logo from '../assets/페스타뷰 로고.png'

const NavIcon = ({ name }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'chart' ? <><path d="M4 4v16h16M8 15v-4m5 4V7m5 8V9" /></> : name === 'folder' ? <path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9H3Z" /> : <><path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1ZM12 6v14" /></>}
  </svg>
)

const Sidebar = ({ collapsed, onToggle, activeScreen = 'analysis' }) => {
  const navigate = useNavigate()
  const openCriteria = useAnalysisCriteria()
  const { requestWorkspace } = useWorkspaceAccess()
  const { user, status } = useAuth()
  const displayName = user?.name?.trim() || '사용자'
  return (
  <aside id="workspace-sidebar" className="sidebar" aria-label="주 메뉴">
    <div className="sidebar-brand">
      <AppLink className="brand-link" href="/" aria-label="FestaView 홈">
        <img className="brand-symbol" src={logo} alt="" />
        <span className="sidebar-label">FestaView</span>
      </AppLink>
    </div>
    <button type="button" className="sidebar-toggle" onClick={onToggle} aria-expanded={!collapsed} aria-controls="workspace-sidebar" aria-label={collapsed ? '사이드바 펼치기' : '사이드바 접기'} title={`${collapsed ? '사이드바 펼치기' : '사이드바 접기'} (Ctrl+\\)`}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d={collapsed ? 'm8 5 5 5-5 5' : 'm12 5-5 5 5 5'} /></svg>
    </button>
    <div className="sidebar-scroll">
      <p className="sidebar-section-label sidebar-label">축제 워크스페이스</p>
      <nav className="sidebar-menu">
        <AppLink className={`menu-button${activeScreen === 'analysis' ? ' active' : ''}`} href="/?screen=SCR_02" aria-current={activeScreen === 'analysis' ? 'page' : undefined} aria-label="축제 분석" title={collapsed ? '축제 분석' : undefined}><NavIcon name="chart" /><span className="sidebar-label">축제 분석</span></AppLink>
        <button type="button" className={`menu-button${activeScreen === 'workspace' ? ' active' : ''}`} aria-current={activeScreen === 'workspace' ? 'page' : undefined} onClick={() => requestWorkspace('/?screen=SCR_04')} aria-label="내 축제 작업실" title={collapsed ? '내 축제 작업실' : undefined}><NavIcon name="folder" /><span className="sidebar-label">내 축제 작업실</span></button>
      </nav>
      <div className="sidebar-bottom">
        <button type="button" className="menu-button" onClick={openCriteria} aria-label="분석 기준" title={collapsed ? '분석 기준' : undefined}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v2"/></svg><span className="sidebar-label">분석 기준</span></button>
        <button type="button" className="menu-button" onClick={() => navigate('/#usage-guide')} aria-label="이용 가이드" title={collapsed ? '이용 가이드' : undefined}><NavIcon name="guide" /><span className="sidebar-label">이용 가이드</span></button>
        {!user && status !== 'checking' && <div className="sidebar-demo sidebar-label"><p>데모 워크스페이스</p><p>가상 축제 데이터로<br />분석부터 과제 저장까지 경험하세요.</p></div>}
        {user || status === 'checking'
          ? <div className="sidebar-account" aria-live="polite">
              <span className="account-avatar" title={user ? displayName : '로그인 확인 중'}>{user ? Array.from(displayName)[0] : '…'}</span>
              <div className="sidebar-label"><strong>{user ? `${displayName}님` : '로그인 확인 중'}</strong><small>{user ? user.org_name || '로그인 계정' : '잠시만 기다려 주세요.'}</small></div>
            </div>
          : <button type="button" className="sidebar-account sidebar-account-guest" onClick={() => navigate(authUrl('login'))} aria-label="로그인하고 작업 저장하기" title={collapsed ? '로그인' : undefined}>
              <span className="account-avatar" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg></span>
              <span className="sidebar-label"><strong>로그인하고 작업 저장하기</strong><small>과제를 계정에 보관합니다.</small></span>
            </button>}
      </div>
    </div>
  </aside>
)
}

export default Sidebar


