// Existing enriched review responses take precedence; otherwise use batch API.
export async function enrichReviewHighlights(reviews, signal) {
  const missing = reviews.filter(row => !Array.isArray(row.highlights))
  const results = new Map()
  try {
    for(let offset=0;offset<missing.length;offset+=200) {
      const batch=missing.slice(offset,offset+200)
      const response=await fetch('/api/analytics/highlights',{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({texts:batch.map(row=>row.content || '')}), signal,
      })
      const body=await response.json()
      if(!response.ok || !body.ok || !Array.isArray(body.data) || body.data.length!==batch.length) throw new Error('Invalid highlight response')
      batch.forEach((row,i)=>results.set(row.review_id,{
        highlights:Array.isArray(body.data[i].highlights)?body.data[i].highlights:[],
        highlight_analysis_version:body.lexicon_version,
      }))
    }
  } catch(error) {
    if(error.name==='AbortError') throw error
    // Reading evidence remains available when the optional endpoint is offline.
  }
  return reviews.map(row=>({...row,...results.get(row.review_id)}))
}
