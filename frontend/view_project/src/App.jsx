import ErrorState from './components/ErrorState'
import AccountMenu, { AccountPage } from './components/AccountMenu'
import WorkspacePage from './pages/WorkspacePage'
import CollaborationPage from './pages/CollaborationPage'
import { useWorkspaceAccess } from './services/WorkspaceAccess'
import { useLocation, useNavigate } from 'react-router'
import HomeHeader from './components/HomeHeader'
import AppLink from './utils/AppLink'
import { initializeAuth, useAuth } from './services/auth'
import React, { useEffect, useState } from 'react'
import Sidebar from './components/Sidebar.jsx'
import HomePage from './pages/HomePage.jsx'
import PricingPage from './pages/PricingPage.jsx'
import AnalysisPage from './pages/AnalysisPage.jsx'
import './App.css'
import './typography.css'
import './scr02-updates.css'
import AuthPage from './pages/AuthPage'
import { authUrl } from './utils/authNavigation'
import { getPlanAccess } from './services/planAccess'

const App = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, status } = useAuth()
  const { requestWorkspace } = useWorkspaceAccess()
  const screen = new URLSearchParams(location.search).get('screen')
  const isCollaboration = screen === 'SCR_COLLAB'
  const isWorkspace = ['SCR_04', 'SCR_05', 'SCR_COLLAB'].includes(screen)
  useEffect(() => {
    if (isWorkspace && status === 'anonymous' && !user && !location.pathname.startsWith('/auth/')) {
      requestWorkspace(location.pathname + location.search + location.hash, { direct: true })
    }
  }, [isWorkspace, status, user, location.pathname, location.search, location.hash, requestWorkspace])
  useEffect(() => { initializeAuth() }, [])
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const [openRequest, setOpenRequest] = useState(null)
  const [workspaceGuideOpen, setWorkspaceGuideOpen] = useState(false)
  const openPanel = type => setOpenRequest({ type })

  useEffect(() => {
    const handleKey = event => {
      if ((event.ctrlKey || event.metaKey) && event.code === 'Backslash') {
        event.preventDefault()
        setCollapsed(value => !value)
      }
    }
    window.addEventListener('keydown', handleKey)
return () => window.removeEventListener('keydown', handleKey)
  }, [])

  if (!['/', '/auth/login', '/auth/signup'].includes(location.pathname) || (location.pathname === '/' && screen && !['SCR_01', 'SCR_02', 'SCR_04', 'SCR_05', 'SCR_08', 'SCR_ACCOUNT', 'SCR_COLLAB'].includes(screen))) return <><HomeHeader /><ErrorState kind={404} /></>
  if (location.pathname === '/auth/login') return <AuthPage key="login" />
  if (location.pathname === '/auth/signup') return <AuthPage key="signup" mode="signup" />
  if ((isWorkspace || screen === 'SCR_ACCOUNT') && status === 'unavailable') return <><HomeHeader /><ErrorState kind="offline" onRetry={() => initializeAuth()} /></>
  if (isWorkspace && status === 'checking') return <p role="status">로그인 정보를 확인하는 중입니다.</p>
  if (isWorkspace && !user) return <><HomeHeader /><HomePage /></>
  if (isCollaboration && !getPlanAccess(user).isEnterprise) {
    return <><HomeHeader /><main style={{ maxWidth: 940, margin: '0 auto', padding: '56px 24px' }}><div className="fv-workroom"><section className="panel empty-state"><span className="wr-eyebrow">Enterprise 전용</span><h1>팀 작업공간은 Enterprise 플랜에서 사용할 수 있어요.</h1><p>팀원 초대, 프로젝트별 역할 권한, 초안 검토·승인과 변경 이력을 조직 단위로 관리하는 기능입니다.</p><div className="wr-actions"><AppLink className="btn primary" href="/?screen=SCR_08">Enterprise 알아보기</AppLink><AppLink className="btn" href="/?screen=SCR_04">작업실로 돌아가기</AppLink></div></section></div></main></>
  }
  if (isWorkspace && String(user?.plan_type || 'FREE').toUpperCase() === 'FREE') {
    return <><HomeHeader /><main style={{ maxWidth: 940, margin: '0 auto', padding: '56px 24px' }}><div className="fv-workroom"><section className="panel empty-state"><span className="wr-eyebrow">작업실 이용</span><h1>프로젝트 이용 플랜부터 작업실을 사용할 수 있어요.</h1><p>무료 체험에서는 축제 분석을 둘러볼 수 있고, 자료 등록·후기 대조·개선 초안 작성은 프로젝트 이용 플랜부터 제공돼요.</p><div className="wr-actions"><AppLink className="btn primary" href="/?screen=SCR_08">이용 방식 보기</AppLink><AppLink className="btn" href="/?screen=SCR_02">축제 분석 둘러보기</AppLink></div></section></div></main></>
  }
  if (screen !== 'SCR_02' && !isWorkspace) {
    return <><HomeHeader />{screen === 'SCR_ACCOUNT' ? <AccountPage /> : screen === 'SCR_08' ? <PricingPage /> : <HomePage />}</>
  }

  return (
    <div className={`app-layout${collapsed ? ' is-collapsed' : ''}`}>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(value => !value)} onOpenPanel={openPanel} activeScreen={isWorkspace ? 'workspace' : 'analysis'} />
      <div className="workspace-shell">
        <header className="workspace-topbar">
          <div><AppLink href="/">홈</AppLink><span>{isCollaboration ? '팀 작업공간' : isWorkspace ? '내 축제 작업실' : '축제 분석'}</span></div>
          <div><span className="workspace-demo">● 축제 운영 분석</span><button type="button" onClick={() => isWorkspace ? setWorkspaceGuideOpen(true) : openPanel('guide')}>ⓘ 도움말</button>{user ? <AccountMenu /> : <><button type="button" className="scr02-login" onClick={() => navigate(authUrl('login'))}>로그인</button><button type="button" className="scr02-signup" onClick={() => navigate(authUrl('signup'))}>회원가입</button></>}</div>
        </header>
        <main id="main" className="main-content">{isCollaboration ? <CollaborationPage guideOpen={workspaceGuideOpen} onCloseGuide={() => setWorkspaceGuideOpen(false)} /> : isWorkspace ? <WorkspacePage guideOpen={workspaceGuideOpen} onCloseGuide={() => setWorkspaceGuideOpen(false)} /> : <AnalysisPage openRequest={openRequest} />}</main>
      </div>
    </div>
  )
}

export default App
