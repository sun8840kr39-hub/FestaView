import { useEffect, useState } from 'react'
import { loadFestivalAnalysis } from '../services/festivalAnalysis'
import { useAuth } from '../services/auth'
import LiveEvidence from './LiveEvidence'

export default function HomeEvidencePanel({ festivalId, category, onClose }) {
  const [reviews,setReviews]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0)
  const {user}=useAuth()
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');/* Retain existing evidence until refresh completes. */
    loadFestivalAnalysis(festivalId,controller.signal).then(result=>{setReviews(result.reviews);setLoading(false)}).catch(e=>{if(e.name!=='AbortError'){setError(e.message);setLoading(false)}})
    return()=>controller.abort()
  },[festivalId,retry,user?.user_id])
  return <LiveEvidence reviews={reviews} initial={{topic:category.category_name,tag:'전체',sentiment:'전체',channel:'전체'}} festival_id={festivalId} onClose={onClose} loading={loading} error={error} onRetry={()=>setRetry(v=>v+1)}/>
}
