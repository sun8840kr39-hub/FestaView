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
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const [openRequest, setOpenRequest] = useState(null)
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

  if (window.location.pathname === '/auth/login') return <AuthPage key="login" />
  if (window.location.pathname === '/auth/signup') return <AuthPage key="signup" mode="signup" />
  if (['SCR_04', 'SCR_05'].includes(new URLSearchParams(window.location.search).get('screen'))) return <AuthPage />

  if (new URLSearchParams(window.location.search).get('screen') === 'SCR_08') return <PricingPage />

  if (new URLSearchParams(window.location.search).get('screen') !== 'SCR_02') {
    return <HomePage />
  }

  return (
    <div className={`app-layout${collapsed ? ' is-collapsed' : ''}`}>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(value => !value)} onOpenPanel={openPanel} />
      <div className="workspace-shell">
        <header className="workspace-topbar">
          <div><a href="/">홈</a><span>축제 분석</span></div>
          <div><span className="workspace-demo">● 데모 데이터로 살펴보는 중</span><button type="button" onClick={() => openPanel('guide')}>ⓘ 도움말</button><button type="button" className="scr02-login" onClick={() => window.location.assign(authUrl('login'))}>로그인</button><button type="button" className="scr02-signup" onClick={() => window.location.assign(authUrl('signup'))}>회원가입</button></div>
        </header>
        <main id="main" className="main-content"><AnalysisPage openRequest={openRequest} /></main>
      </div>
    </div>
  )
}

export default App

