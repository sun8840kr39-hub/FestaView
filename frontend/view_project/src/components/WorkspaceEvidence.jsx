import { useAuth } from '../services/auth'
import useRetainedQuery from '../services/useRetainedQuery'
import { loadFestivalAnalysis } from '../services/festivalAnalysis'
import { getApi } from '../services/api'
import { enrichReviewHighlights } from '../services/reviewHighlights'
import LiveEvidence from './LiveEvidence'
export default function WorkspaceEvidence({ festivalId, initial, onClose }) {
  const { user } = useAuth()
  const reviewId = initial.reviewIds?.length === 1 ? initial.reviewIds[0] : null
  const query = useRetainedQuery(JSON.stringify([festivalId, user?.user_id, user?.plan_type, reviewId]), async signal => {
    if (!reviewId) return loadFestivalAnalysis(festivalId, signal)
    const result = await getApi(`/festivals/${encodeURIComponent(festivalId)}/reviews?review_id=${encodeURIComponent(reviewId)}&limit=1`, signal)
    return { reviews: await enrichReviewHighlights(result.data, signal) }
  })
  return <LiveEvidence reviews={query.data?.reviews || []} initial={initial} festival_id={festivalId} onClose={onClose} loading={query.pending} error={query.error} onRetry={query.reload} />
}
