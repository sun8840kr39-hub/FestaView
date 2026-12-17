import { createContext, useContext, useCallback } from 'react'
import { useNavigate } from 'react-router'
import { safeReturnPath } from '../utils/authNavigation'
const AccessContext = createContext(null)
export function isWorkspaceDestination(value) {
  try { const url = new URL(value, window.location.origin); return url.origin === window.location.origin && ['SCR_04', 'SCR_05', 'SCR_COLLAB'].includes(url.searchParams.get('screen')) && !url.pathname.startsWith('/auth/') } catch { return false }
}
export function WorkspaceAccessProvider({ children }) {
  const navigate = useNavigate()
  const requestWorkspace = useCallback((target = '/?screen=SCR_04') => {
    const url = new URL(target, window.location.origin)
    navigate(safeReturnPath(url.pathname + url.search + url.hash))
  }, [navigate])
  return <AccessContext.Provider value={{ requestWorkspace }}>{children}</AccessContext.Provider>
}
export const useWorkspaceAccess = () => useContext(AccessContext)
