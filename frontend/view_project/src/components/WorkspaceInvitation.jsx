import { lockBodyScroll } from '../utils/bodyScrollLock'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import logo from '../assets/페스타뷰 로고.png'
import './WorkspaceInvitation.css'

function LineIcon({kind}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{kind==='quote'?<><path d="M20 11a8 8 0 0 1-8 8H7l-4 3V11a8 8 0 1 1 17 0Z"/><path d="M8 10h8M8 14h5"/></>:kind==='check'?<><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 12 3 3 7-8"/></>:<><path d="M6 3h8l4 4v14H6Z"/><path d="M13 3v5h5M9 12h6M9 16h6"/></>}</svg>
}
export default function WorkspaceInvitation({onClose,onAuthenticate,variant="workspace",taskLabel="",error="",onViewPlans}) {
  const ref=useRef(null),timer=useRef(null),[closing,setClosing]=useState(false)
  const isWorkspaceUpgrade=variant==='workspace-upgrade'
  const isUpgrade=variant==='upgrade'||isWorkspaceUpgrade
  const isReview=variant==='reviews'||variant==='upgrade'
  const isTask=variant==='task'
  const labels=['후기 근거','개선 과제','기획 초안']
  useEffect(()=>{
    const opener=document.activeElement,unlock=lockBodyScroll()
    ref.current.showModal()
    return()=>{clearTimeout(timer.current);unlock();if(opener?.isConnected)opener.focus({preventScroll:true})}
  },[])
  const close=()=>{if(timer.current)return;setClosing(true);timer.current=setTimeout(onClose,window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:180)}
  return createPortal(<dialog ref={ref} className={`fv-workspace-invite${closing?' is-closing':''}`} aria-labelledby="workspace-invite-title" aria-describedby="workspace-invite-description" onCancel={event=>{event.preventDefault();close()}} onClick={event=>{if(event.target===ref.current)close()}}>
    <div className="invite-card">
      <button className="invite-close" type="button" aria-label="가입 안내 닫기" onClick={close}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      <div className={`invite-visual invite-product-tour${isReview?' invite-review-scene':''}`}>
        <div className="invite-brand"><img src={logo} alt=""/><span>FestaView</span></div>
        {isReview?<div className="review-float-scene" aria-label="후기 활용 예시">
          <article className="review-float-card review-float-one"><span className="comment-avatar avatar-peach" aria-hidden="true">김</span><div className="comment-content"><header><strong>김**</strong><span>주차 · 안내</span></header><p>주차장 찾기가<br/><mark className="negative">조금 어려웠어요.</mark></p></div></article>
          <article className="review-float-card review-float-two"><span className="comment-avatar avatar-blue" aria-hidden="true">이</span><div className="comment-content"><header><strong>이**</strong><span>먹거리 · 만족</span></header><p>지역 음식도 다양하고<br/><mark className="positive">맛있어서 좋았어요!</mark></p></div></article>
          <article className="review-float-card review-float-three"><span className="comment-avatar avatar-purple" aria-hidden="true">박</span><div className="comment-content"><header><strong>박**</strong><span>대기 줄 · 운영</span></header><p>체험은 재미있는데<br/><mark className="negative">줄이 길어 아쉬워요.</mark></p></div></article>
          <article className="review-float-card review-float-four"><span className="comment-avatar avatar-green" aria-hidden="true">최</span><div className="comment-content"><header><strong>최**</strong><span>부스 · 체험</span></header><p>아이들과 함께<br/><mark className="positive">즐겁게 체험했어요.</mark></p></div></article>
          <article className="review-float-card review-float-five"><span className="comment-avatar avatar-peach" aria-hidden="true">정</span><div className="comment-content"><header><strong>정**</strong><span>부스 · 안내</span></header><p>안내해 주시는 분들이<br/><mark className="positive">친절해서 편했어요.</mark></p></div></article>
          <span className="comment-spark spark-one" aria-hidden="true"/><span className="comment-spark spark-two" aria-hidden="true"/><span className="comment-spark spark-three" aria-hidden="true"/>
        </div>:<div className="tour-stage">
          <div className="tour-reel-viewport"><div className="tour-reel">{[2,0,1,2,0,1].map((step,index)=><div className="tour-window" key={index} aria-hidden={index===0||index>3?true:undefined}>
            <div className="tour-window-bar"><span/><span/><span/><small>내 축제 작업실</small></div>
            <div className="tour-page">
              <div className="tour-page-heading"><span>0{step+1}</span><strong>{labels[step]}</strong><small>활용 예시</small></div>
              {step===0?<>
                <p className="tour-eyebrow">방문객의 말에서 시작하세요</p>
                <h3>어떤 점이 불편했을까요?</h3>
                <div className="tour-category"><span>주차</span><span>혼잡</span><b>부정</b></div>
                <blockquote>“행사는 즐거웠지만,<br/><mark>주차 안내가 부족해</mark><br/>입구에서 한참 헤맸어요.”</blockquote>
                <div className="tour-source"><LineIcon kind="quote"/><span>후기 속 표현을 확인하고<br/>개선할 지점을 찾아보세요.</span></div>
              </>:step===1?<>
                <p className="tour-eyebrow">확인한 문제를 우리 프로젝트에</p>
                <h3>필요한 과제만 모아보세요.</h3>
                <div className="tour-project"><LineIcon kind="doc"/><div><strong>우리 축제 운영계획</strong><small>연결할 개선 과제</small></div></div>
                <div className="tour-task selected"><span>✓</span><div><strong>주차 안내 개선</strong><small>진입 안내와 표지판 보완</small></div></div>
                <div className="tour-task"><span/><div><strong>행사 동선 정비</strong><small>입·퇴장 흐름 검토</small></div></div>
                <div className="tour-selection">선택한 과제 <b>1개</b><span>프로젝트에 연결 →</span></div>
              </>:<>
                <p className="tour-eyebrow">자료와 후기 근거를 함께 활용</p>
                <h3>기획 보완을 시작하세요.</h3>
                <div className="tour-document"><div className="tour-doc-label"><LineIcon kind="doc"/>운영계획 보완 초안<small>초안</small></div><h4>01. 주차 안내 체계 보완</h4><p>진입 전 안내 표지와 주차 구역별 유도 동선을 점검합니다.</p><div className="tour-citation">연결 근거 · 주차 안내 개선</div><h4>02. 운영 검토 사항</h4><p>현장 여건과 공식 자료를 확인해 세부 운영안을 보완합니다.</p></div>
              </>}
            </div>
          </div>)}</div></div>
        </div>}
      </div>
      <div className="invite-copy">
        <span className="invite-kicker">{isWorkspaceUpgrade?'내 축제 작업실':isUpgrade?'무료 플랜 이용 안내':isReview?'방문 후기 근거':isTask?'개선 과제 담기':'내 축제 작업실'}</span>
        <h2 id="workspace-invite-title">{isWorkspaceUpgrade?<>확인한 근거를 우리 프로젝트로<br/>이어가세요.</>:isUpgrade?<>확인한 근거를<br/>더 깊은 기획으로<br/>이어가세요.</>:isTask?<>개선 과제를 담았어요.<br/>이제 기획으로 이어가세요.</>:isReview?<>수치 뒤에 있는<br/>방문객의 이야기를<br/>확인하세요.</>:<>확인한 근거를 우리 프로젝트로<br/>이어가세요.</>}</h2>
        <p id="workspace-invite-description">{isWorkspaceUpgrade?'후기에서 찾은 개선 과제와 공식 자료를 모아 우리 프로젝트의 기획 보완을 시작하세요. 자료 등록·문서 대조·초안 작성은 프로젝트 이용 플랜부터 제공돼요.':isUpgrade?'한 행사를 준비하나요, 여러 행사를 운영하나요? 우리 팀의 업무에 맞는 이용 방식과 제공 범위를 확인해 보세요.':isTask?'로그인 후 과제를 계정에 저장하고, 작업실에서 프로젝트에 연결해 활용해 보세요.':isReview?'회원가입·로그인 후 선택한 항목의 후기 근거와 긍정·부정 표현을 확인하세요. 무료 플랜에서도 조건별 최대 10문장을 살펴볼 수 있어요.':'회원가입 후 프로젝트를 만들고, 담아둔 개선 과제와 공식 자료를 모아 기획 보완을 시작하세요.'}</p>
        {isUpgrade && <div className="invite-plan-options"><div><strong>프로젝트 이용</strong><span>한 건의 축제·입찰 사업 준비</span></div><div><strong>정기 구독</strong><span>여러 축제 사업을 지속적으로 수행</span></div><small>세부 요금과 제공 범위는 별도 안내·협의합니다.</small></div>}
        {isTask && <div className="invite-selected-task"><span>선택한 개선 과제</span><strong>{taskLabel}</strong><small>담은 과제는 로그인한 계정에서 관리할 수 있어요.</small></div>}
        {error && <p role="alert" className="invite-task-error">{error}</p>}
        <button className="invite-signup" type="button" autoFocus onClick={()=>isUpgrade?onViewPlans?.():onAuthenticate('signup')}>{isUpgrade?'이용 플랜 알아보기':isTask?'무료 회원가입하고 작업실로':'무료 회원가입하고 시작하기'}<span aria-hidden="true">→</span></button>
        <>{!isUpgrade && <p className="invite-login">이미 계정이 있나요? <button type="button" onClick={()=>onAuthenticate('login')}>로그인</button></p>}</>
        <button className="invite-dismiss" type="button" onClick={close}>{isUpgrade?'지금은 무료로 이용할게요':isReview?'미리보기로 돌아가기':isTask?'계속 분석할게요':'먼저 둘러볼게요'}</button>
      </div>
    </div>
  </dialog>,document.body)
}
