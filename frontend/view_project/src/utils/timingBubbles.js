export function monthBubbles(trend, reviews, year = '') {
  return Array.from({length:12},(_,index)=>{
    const month=index+1
    const entries=trend.filter(row=>row.month===month&&(!year||String(row.year)===year))
    const total=entries.reduce((n,row)=>n+row.total,0), negative=entries.reduce((n,row)=>n+row.negative,0)
    return {label:`${month}월`,total,negative,negative_pct:total?negative/total*100:0,
      review_ids:reviews.filter(row=>row.created_at&&Number(row.created_at.slice(5,7))===month&&(!year||row.created_at.slice(0,4)===year)).map(row=>row.review_id)}
  })
}
export const bubbleDiameter=(count,max)=>max>0?68*Math.sqrt(count/max):0
