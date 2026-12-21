// Existing enriched review responses take precedence; otherwise use batch API.
export async function enrichReviewHighlights(reviews, signal) {
  const missing = reviews.filter(row => !Array.isArray(row.highlights))
  const results = new Map()
  for(let offset=0;offset<missing.length;offset+=200) {
    const batch=missing.slice(offset,offset+200)
    try {
      const response=await fetch('/api/analytics/highlights',{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({texts:batch.map(row=>row.content || '')}), signal,
      })
      const body=await response.json()
      if(!response.ok || !body.ok || !Array.isArray(body.data) || body.data.length!==batch.length ||
        body.data.some(row=>!Array.isArray(row?.highlights))) throw new Error('Invalid highlight response')
      batch.forEach((row,i)=>results.set(row.review_id,{
        highlights:body.data[i].highlights,
        highlight_analysis_version:body.lexicon_version,
        analysis_score:Number.isFinite(body.data[i].sentiment_score)?body.data[i].sentiment_score:null,
      }))
    } catch(error) {
      if(error.name==='AbortError') throw error
      // Older servers may not support the batch endpoint. Keep the text visible,
      // but don't let one failed batch suppress all subsequent highlights.
      console.warn('Review highlight request failed; check the analytics API.')
    }
  }
  return reviews.map(row=>({...row,...results.get(row.review_id)}))
}

// 저장된 '부정' 라벨과 문맥 분석 결과가 어긋나는 문장인지. 분석 결과가 없으면 판단하지 않는다.
export function needsLabelCheck(row) {
  return row?.sentiment==='부정' && Number.isFinite(row?.analysis_score) && row.analysis_score>=0
}

// 근거 정렬: 문맥 분석으로도 부정인 문장을 먼저(더 강한 부정 우선), 라벨 확인이 필요한 문장은 뒤로.
export function evidenceRank(row) {
  if(needsLabelCheck(row)) return 1
  return Number.isFinite(row?.analysis_score) ? Math.min(row.analysis_score,0)-1 : 0
}
