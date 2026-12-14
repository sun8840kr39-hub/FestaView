import { useEffect, useState } from 'react'
import './DataRefreshFrame.css'

export default function DataRefreshFrame({pending,error,onRetry,children,className=''}) {
  const [showPending,setShowPending]=useState(false)
  useEffect(()=>{
    if(!pending){setShowPending(false);return}
    const timer=setTimeout(()=>setShowPending(true),200)
    return()=>clearTimeout(timer)
  },[pending])
  return <div className={`fv-data-refresh ${className}`} aria-busy={pending}>
    {((pending&&showPending)||error)&&<div className="fv-refresh-status" role={error?'alert':'status'}>{error?<>{error} {onRetry&&<button onClick={onRetry}>다시 시도</button>}</>: '새 조건을 불러오는 중 · 이전 결과를 표시하고 있습니다'}</div>}
    <div className="fv-refresh-content" inert={pending||!!error}>{children}</div>
  </div>
}
