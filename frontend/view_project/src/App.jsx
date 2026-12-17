import ErrorState from './components/ErrorState'
import AccountMenu, { AccountPage } from './components/AccountMenu'
import WorkspacePage from './pages/WorkspacePage'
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

const App = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, status } = useAuth()
  const { requestWorkspace } = useWorkspaceAccess()
  const screen = new URLSearchParams(location.search).get('screen')
  const isWorkspace = ['SCR_04', 'SCR_05'].includes(screen)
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

  if (!['/', '/auth/login', '/auth/signup'].includes(location.pathname) || (location.pathname === '/' && screen && !['SCR_01', 'SCR_02', 'SCR_04', 'SCR_05', 'SCR_08', 'SCR_ACCOUNT'].includes(screen))) return <><HomeHeader /><ErrorState kind={404} /></>
  if (location.pathname === '/auth/login') return <AuthPage key="login" />
  if (location.pathname === '/auth/signup') return <AuthPage key="signup" mode="signup" />
  if ((isWorkspace || screen === 'SCR_ACCOUNT') && status === 'unavailable') return <><HomeHeader /><ErrorState kind="offline" onRetry={() => initializeAuth()} /></>
  if (isWorkspace && status === 'checking') return <p role="status">로그인 정보를 확인하는 중입니다.</p>
  if (isWorkspace && !user) return <><HomeHeader /><HomePage /></>
  if (screen !== 'SCR_02' && !isWorkspace) {
    return <><HomeHeader />{screen === 'SCR_ACCOUNT' ? <AccountPage /> : screen === 'SCR_08' ? <PricingPage /> : <HomePage />}</>
  }

  return (
    <div className={`app-layout${collapsed ? ' is-collapsed' : ''}`}>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(value => !value)} onOpenPanel={openPanel} activeScreen={isWorkspace ? 'workspace' : 'analysis'} />
      <div className="workspace-shell">
        <header className="workspace-topbar">
          <div><AppLink href="/">홈</AppLink><span>{isWorkspace ? '내 축제 작업실' : '축제 분석'}</span></div>
          <div><span className="workspace-demo">● 축제 운영 분석</span><button type="button" onClick={() => isWorkspace ? setWorkspaceGuideOpen(true) : openPanel('guide')}>ⓘ 도움말</button>{user ? <AccountMenu /> : <><button type="button" className="scr02-login" onClick={() => navigate(authUrl('login'))}>로그인</button><button type="button" className="scr02-signup" onClick={() => navigate(authUrl('signup'))}>회원가입</button></>}</div>
        </header>
        <main id="main" className="main-content">{isWorkspace ? <WorkspacePage guideOpen={workspaceGuideOpen} onCloseGuide={() => setWorkspaceGuideOpen(false)} /> : <AnalysisPage openRequest={openRequest} />}</main>
      </div>
    </div>
  )
}

export default App
