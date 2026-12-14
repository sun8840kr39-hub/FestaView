// Consume server UTF-16 offsets only. Never infer sentiment in the browser.
export function sentimentSegments(text = '', highlights = []) {
  const spans = (Array.isArray(highlights) ? highlights : []).filter(h =>
    h && Number.isInteger(h.start) && Number.isInteger(h.end) && h.start >= 0 &&
    h.end > h.start && h.end <= text.length && typeof h.text === 'string' &&
    text.slice(h.start,h.end) === h.text && ['긍정','부정','positive','negative'].includes(h.polarity)
  ).sort((a,b)=>a.start-b.start || b.end-a.end)
  const segments = []
  let cursor = 0
  for (const span of spans) {
    if (span.start < cursor) continue
    if (span.start > cursor) segments.push({text:text.slice(cursor,span.start),polarity:null})
    segments.push({text:text.slice(span.start,span.end),polarity:['긍정','positive'].includes(span.polarity)?'positive':'negative'})
    cursor=span.end
  }
  if(cursor<text.length) segments.push({text:text.slice(cursor),polarity:null})
  return segments
}
