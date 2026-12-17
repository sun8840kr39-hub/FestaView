import { useLocation, useNavigate } from 'react-router'
import WorkspaceInvitation from './WorkspaceInvitation'
import { authUrl } from '../utils/authNavigation'

export default function MemberAccessGate({ upgrade = false }) {
  const location = useLocation()
  const navigate = useNavigate()
  const screen = new URLSearchParams(location.search).get('screen')
  const variant = upgrade ? 'workspace-upgrade' : ['SCR_04', 'SCR_05', 'SCR_COLLAB'].includes(screen) ? 'workspace' : 'reviews'
  const destination = location.pathname + location.search + location.hash
  return <WorkspaceInvitation key={destination} variant={variant}
    onClose={() => navigate('/', { replace: true })}
    onViewPlans={() => navigate('/?screen=SCR_08')}
    onAuthenticate={mode => navigate(authUrl(mode, destination))} />
}
