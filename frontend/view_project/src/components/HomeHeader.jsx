import { useLocation, useNavigate } from 'react-router'
import AppLink from '../utils/AppLink'
import { useAuth, logout } from '../services/auth'
import logo from '../assets/페스타뷰 로고.png'
import { useEffect, useId, useRef, useState } from 'react'
import defaults from '../data/homeHeaderData'
import { authUrl } from '../utils/authNavigation'
import './HomeHeader.css'

export default function HomeHeader({ data = defaults }) {
  const { user, status } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const hash = location.hash
  const menuId = useId()
  const toggle = useRef(null)
  const current = location.pathname + location.search
  const isCurrent = href => href.includes('#') ? hash === href.slice(href.indexOf('#')) : href === '/' ? current === '/' && !hash : href.startsWith('?') && location.search === href
  useEffect(() => {
    if (!menuOpen) return
    const close = event => {
      if (event.key === 'Escape') { setMenuOpen(false); toggle.current?.focus() }
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [menuOpen])
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1025px)')
    const close = event => { if (event.matches) setMenuOpen(false) }
    media.addEventListener('change', close)
    return () => media.removeEventListener('change', close)
  }, [])
  const openAuth = (event, mode) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setMenuOpen(false)
    navigate(authUrl(mode))
  }
  const navLink = (item, desktop) => <AppLink key={item.label} className={desktop ? 'nav-link' : undefined} href={item.link.value} aria-current={isCurrent(item.link.value) ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{item.label}</AppLink>
  return <>
    <div className="fv-home-header"><div className="header-block">
      <div className="header-spacer" aria-hidden="true" />
      <header className="site-header">
        <div className="header-inner">
          <AppLink className="brand" href="/" aria-label={`${data.brandName} 홈`}>
            <img className="brand-image" src={logo} alt="" />
            <span className="brand-name">{data.brandName}</span>
          </AppLink>
          <nav className="desktop-nav" aria-label="주 내비게이션">{data.navItems.map(item => navLink(item, true))}</nav>
          <div className="header-actions">{user && <><span className="header-user">{user.name}님</span><button type="button" className="auth-logout" onClick={logout}>로그아웃</button></>}
            {!user && status !== 'checking' && data.showLoginButton && <AppLink className="button button-quiet header-login" href={authUrl('login')} onClick={event => openAuth(event, 'login')}>{data.loginText}</AppLink>}
            {!user && status !== 'checking' && data.showSignupButton && <AppLink className="button button-primary" href={authUrl('signup')} onClick={event => openAuth(event, 'signup')}>{data.signupText}</AppLink>}
            <button type="button" className="menu-toggle" ref={toggle} aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'} aria-expanded={menuOpen} aria-controls={menuId} onClick={() => setMenuOpen(value => !value)}>
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={menuOpen ? 'm6 6 12 12M18 6 6 18' : 'M4 6h16M4 12h16M4 18h16'} /></svg>
            </button>
          </div>
        </div>
        {menuOpen && <nav className="mobile-nav" id={menuId} aria-label="모바일 내비게이션">
          {data.navItems.map(item => navLink(item, false))}
          {data.showLoginButton && <AppLink href={authUrl('login')} onClick={event => openAuth(event, 'login')}>{data.loginText}</AppLink>}
        </nav>}
      </header>
    </div></div>
  </>
}


