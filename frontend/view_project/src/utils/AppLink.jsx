import { Link, useLocation } from 'react-router'
import { isWorkspaceDestination, useWorkspaceAccess } from '../services/WorkspaceAccess'

export default function AppLink({ href, onClick, ...props }) {
  const location = useLocation()
  const access = useWorkspaceAccess()
  const to = href?.startsWith('#') ? location.pathname + location.search + href : href || '#'
  const handleClick = event => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target === '_blank' || props.download != null) return
    if (access && isWorkspaceDestination(to)) {
      event.preventDefault()
      access.requestWorkspace(to)
    }
  }
  return <Link to={to} {...props} onClick={handleClick} />
}
