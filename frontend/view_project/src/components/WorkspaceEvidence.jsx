import { useAuth } from '../services/auth'
import useRetainedQuery from '../services/useRetainedQuery'
import { loadFestivalAnalysis } from '../services/festivalAnalysis'
import LiveEvidence from './LiveEvidence'
export default function WorkspaceEvidence({ festivalId, initial, onClose }) {
  const { user } = useAuth()
  const query = useRetainedQuery(JSON.stringify([festivalId, user?.user_id, user?.plan_type]), signal => loadFestivalAnalysis(festivalId, signal))
  return <LiveEvidence reviews={query.data?.reviews || []} initial={initial} festival_id={festivalId} onClose={onClose} loading={query.pending} error={query.error} onRetry={query.reload} />
}
