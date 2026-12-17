import { useLayoutEffect, useRef } from 'react'
import { useAuth } from '../services/auth'
import { useLocation, useNavigationType } from 'react-router'

export default function RouteScroll() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const { status, user } = useAuth()
  const screen = new URLSearchParams(location.search).get('screen')
  const invitationOpen = location.pathname === '/' && ((status === 'anonymous' && ['SCR_02', 'SCR_04', 'SCR_05', 'SCR_ACCOUNT', 'SCR_COLLAB'].includes(screen)) || (status === 'authenticated' && String(user?.plan_type || 'FREE').toUpperCase() === 'FREE' && ['SCR_04', 'SCR_05', 'SCR_COLLAB'].includes(screen)))
  const previousInvitation = useRef(false)
  useLayoutEffect(() => {
    const wasInvitation = previousInvitation.current
    previousInvitation.current = invitationOpen
    // Opening a membership dialog keeps the home preview and its scroll position.
    if (invitationOpen || (wasInvitation && location.pathname === '/' && (!screen || screen === 'SCR_01'))) return
    let observer
    let lastPosition
    let stopped = false
    const stopTracking = () => { stopped = true; observer?.disconnect() }
    const alignAnchor = () => {
      if (stopped) return
      const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)))
      if (!target) return
      const position = target.getBoundingClientRect().top + window.scrollY
      if (lastPosition !== undefined && Math.abs(lastPosition - position) < 1) return
      const first = lastPosition === undefined
      lastPosition = position
      target.scrollIntoView({ block: 'start', behavior: first && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' })
    }
    const frame = requestAnimationFrame(() => {
      if (location.hash) {
        alignAnchor()
        const target = document.getElementById(decodeURIComponent(location.hash.slice(1)))
        if (target?.parentElement) {
          observer = new ResizeObserver(alignAnchor)
          observer.observe(target.parentElement)
        }
      } else if (navigationType !== 'POP') {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      }
    })
    // Stop correcting asynchronous layout changes as soon as the user interacts.
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown']
    events.forEach(type => window.addEventListener(type, stopTracking, { passive: true }))
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      events.forEach(type => window.removeEventListener(type, stopTracking))
    }
  }, [location.key, location.hash, navigationType, invitationOpen])
  return null
}
