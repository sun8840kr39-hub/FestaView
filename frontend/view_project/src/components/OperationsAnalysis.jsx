import ReviewPageStatus from './ReviewPageStatus'
import useRetainedQuery from '../services/useRetainedQuery'
import { getApi } from '../services/api'
import { enrichReviewHighlights } from '../services/reviewHighlights'
import TaskSavedNotice from './TaskSavedNotice'
import { useAnalysisCriteria } from './AnalysisCriteria'
import { isFreePlan } from '../services/planAccess'
import { useAccountTasks } from '../services/accountTasks'
import WorkspaceInvitation from './WorkspaceInvitation'
import { useNavigate } from 'react-router'
import { authUrl } from '../utils/authNavigation'
import ReviewHighlight from './ReviewHighlight'
import CopyCitation from './CopyCitation'
import { evidenceRank, needsLabelCheck } from '../services/reviewHighlights'
import { isSmallSample, SMALL_SAMPLE_LABEL, SMALL_SAMPLE_THRESHOLD, smallSampleTitle } from '../utils/sampleSize'
import AppLink from '../utils/AppLink'
import { useAuth } from '../services/auth'
import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import defaults from '../data/operationsData'
import './OperationsAnalysis.css'

const TASK_INVITE_SEEN = 'festaview-task-invitation-seen-v1'
let taskInviteSeenThisSession = false

const STORAGE_KEY = 'festaview-operations-savedIssues-v1'
const keyOf = issue => `${issue.topicName}|${issue.name}`
const format = (template, values) => String(template || '').replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match)

function originalUrl(link) {
  if (!link?.value) return null
  const value = String(link.value).trim()
  return /^(https?:\/\/|\/[^/]|#)/i.test(value) ? value : null
}

/** 운영 항목별 후기 분석 섹션. p는 식스샵의 property 객체와 같습니다. */
export default function OperationsAnalysis({ data = defaults, onSelectionChange, onSavedChange, channel = '전체', onOpenEvidence, storageKey: legacyStorageKey = STORAGE_KEY, festival_id }) {
  const { user } = useAuth()
  const storageKey = festival_id || legacyStorageKey
  const accountTasks = useAccountTasks()
  const navigate = useNavigate()
  const [reviewInvitation,setReviewInvitation] = useState(false)
  const [taskInvitation,setTaskInvitation] = useState(null)
  const [taskNotice,setTaskNotice] = useState('')
  const [taskError,setTaskError] = useState('')
  const [topic, setTopic] = useState('all')
  const [issueKey, setIssueKey] = useState(null)
  const [sort, setSort] = useState('relevance')
  const [reviewPagination, setReviewPagination] = useState({ context: '', page: 1 })
  const [expanded, setExpanded] = useState(false)
  const saved = useMemo(() => accountTasks.tasks.filter(row => row.kind === 'analysis' && row.scope === storageKey).map(row => row.key), [accountTasks.tasks, storageKey])
  const basket = { error: !!accountTasks.error }
  const [saveFailure, setSaveFailure] = useState(null)
  const restoreTasks = () => accountTasks.reload()
  const openCriteria = useAnalysisCriteria()
  const id = useId().replaceAll(':', '')
  const p = data
  const activeTopic = topic === 'all' || p.topics.some(item => item.name === topic) ? topic : 'all'
  const limit = Number(p.initialIssueCount) || 5
  const matching = [...p.issues].sort((a, b) => b.negativeCount - a.negativeCount).filter(issue => activeTopic === 'all' || issue.topicName === activeTopic)
  const shown = expanded ? matching : matching.slice(0, limit)
  const current = shown.find(issue => keyOf(issue) === issueKey) || shown[0] || null
  const currentKey = current ? keyOf(current) : null
  const currentTopic = p.topics.find(item => item.name === current?.topicName)
  const isSaved = currentKey !== null && saved.includes(currentKey)
  const guestEvidence = useRetainedQuery((!user || isFreePlan(user)) && festival_id && current?.category_id ? JSON.stringify([festival_id,current.category_id,current.tag_id,channel,user?.user_id,user?.plan_type]) : null, async signal => {
    const params=new URLSearchParams({category_id:current.category_id,tag_id:current.tag_id || 'none',sentiment:'부정',limit:'10'})
    if(channel!=='전체')params.set('source',channel)
    const result=await getApi(`/festivals/${encodeURIComponent(festival_id)}/reviews?${params}`,signal)
    return {...result,data:await enrichReviewHighlights(result.data,signal)}
  })
  const guestRows = guestEvidence.data?.data.map(row=>({...row,sourceId:row.review_id,date:row.created_at})) || []
  const reviews = [...((!user || isFreePlan(user)) && current?.category_id ? guestRows : current?.reviews || [])].filter(review => channel === '전체' || review.source === channel).map((review, rank) => ({ ...review, rank })).sort((a, b) => sort === 'recent' ? String(b.date).localeCompare(String(a.date)) : evidenceRank(a) - evidenceRank(b) || a.rank - b.rank).slice(0, user && !isFreePlan(user) ? undefined : 10)
  const reviewPageSize = 3
  const reviewContext = JSON.stringify([currentKey, channel, sort])
  const reviewPageCount = Math.ceil(reviews.length / reviewPageSize)
  const reviewPage = reviewPagination.context === reviewContext ? Math.min(reviewPagination.page, Math.max(1, reviewPageCount)) : 1
  const pageReviews = reviews.slice((reviewPage - 1) * reviewPageSize, reviewPage * reviewPageSize)
  const goReviewPage = page => setReviewPagination({ context: reviewContext, page })
  const icon = (name, extra = '') => <svg className={`icon ${extra}`} aria-hidden="true"><use href={`#${id}-${name}`} /></svg>

  useEffect(() => {
    onSavedChange?.(saved)
  }, [saved, onSavedChange, storageKey])

  useEffect(() => {
    onSelectionChange?.({ topic: activeTopic, issue: currentKey })
  }, [activeTopic, currentKey, onSelectionChange])

  const selectTopic = nextTopic => {
    const nextMatching = [...p.issues].sort((a, b) => b.negativeCount - a.negativeCount).filter(issue => nextTopic === 'all' || issue.topicName === nextTopic)
    const nextShown = expanded ? nextMatching : nextMatching.slice(0, limit)
    setTopic(nextTopic)
    setIssueKey(nextShown.some(issue => keyOf(issue) === currentKey) ? currentKey : nextShown[0] ? keyOf(nextShown[0]) : null)
  }
  const toggleExpanded = () => {
    if (expanded && !matching.slice(0, limit).some(issue => keyOf(issue) === currentKey)) setIssueKey(matching[0] ? keyOf(matching[0]) : null)
    setExpanded(!expanded)
  }
  const continueTaskAuth = mode => {
    try {
      navigate(authUrl(mode, `/?screen=SCR_02&festival_id=${encodeURIComponent(festival_id)}`))
    } catch { setTaskError('선택한 과제를 임시 보관하지 못했어요. 브라우저 저장소 설정을 확인해 주세요.') }
  }
  const persistTask = async (key, adding) => {
    if (key === null || accountTasks.loading) return
    try {
      const task = { kind: 'analysis', scope: storageKey, key }
      await (adding ? accountTasks.save(task) : accountTasks.remove(task))
      setSaveFailure(null)
      setTaskNotice(`${key.replace('|', ' · ')} 과제를 ${adding ? '담았어요.' : '제거했어요.'}`)

    } catch {
      setSaveFailure({ key, adding })
      return
    }
    if (!user && adding) {
      let seen = taskInviteSeenThisSession
      try { seen = seen || localStorage.getItem(TASK_INVITE_SEEN) === '1' } catch { /* Use the session fallback when storage is unavailable. */ }
      if (!seen) {
        taskInviteSeenThisSession = true
        try { localStorage.setItem(TASK_INVITE_SEEN, '1') } catch { /* The current session still shows the invitation only once. */ }
        setTaskError('')
        setTaskInvitation(key)
      }
    }
  }
  const toggleIssueSaved = key => persistTask(key, !saved.includes(key))
  const toggleSaved = () => toggleIssueSaved(currentKey)

  return (
    <div className="fv-operations">
      <div className="app">
        <svg className="icon-defs" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <symbol id={`${id}-down`} viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></symbol>
            <symbol id={`${id}-info`} viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10h.01" /></symbol>
            <symbol id={`${id}-plus`} viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></symbol>
            <symbol id={`${id}-check`} viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" /></symbol>
            <symbol id={`${id}-external`} viewBox="0 0 24 24"><path d="M14 4h6v6m0-6-10 10M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4" /></symbol>
            <symbol id={`${id}-quote`} viewBox="0 0 24 24"><path d="M4 7h6v7H5c0 3 2 4 4 4M14 7h6v7h-5c0 3 2 4 4 4" /></symbol>
          </defs>
        </svg>
        <div className="main-analysis">
          {accountTasks.loading && <p role="status">과제를 계정과 동기화하는 중입니다.</p>}
          {basket.error && <div className="analysis-save-error" role="alert"><strong>저장한 과제를 불러오지 못했어요.</strong><p>기존 데이터는 변경하지 않았어요. 서버 연결을 확인한 뒤 다시 시도해 주세요.</p><button type="button" onClick={restoreTasks}>과제 다시 불러오기</button></div>}
          <div className="section-heading">
            <h2>{p.sectionTitle}</h2>
            <button type="button" className="text-button" onClick={openCriteria}>{icon('info')}{p.basisButtonLabel}</button>
          </div>
          <section className="analysis" aria-label={p.sectionTitle}>
            <div className="analysis-tabs" role="group" aria-label="운영 항목 선택" >
              <button type="button" className={`analysis-tab${activeTopic === 'all' ? ' active' : ''}`} aria-pressed={activeTopic === 'all'} onClick={() => selectTopic('all')}>{p.allLabel}<span className="tab-count">{p.allCount}</span></button>
              {p.topics.map(item => <button key={item.name} type="button" className={`analysis-tab${activeTopic === item.name ? ' active' : ''}`} aria-pressed={activeTopic === item.name} onClick={() => selectTopic(item.name)}>{item.name}<span className="tab-count">{item.mentionCount}</span></button>)}
              <span className="tab-hint">{p.tabHint}</span>
            </div>
            <div className="analysis-columns">
              <div className="analysis-left">
                <section className="chart-section" aria-label={p.chartTitle}>
                  <div className="subheading"><h3>{p.chartTitle}</h3><div className="legend"><span><i />부정</span><span><i className="positive" />긍정</span><span><i className="other" />중립·기타</span></div></div>
                  <div className="chart-axis" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
                  <div className="chart-rows">
                    {[...p.topics].sort((a, b) => b.negativeRatio - a.negativeRatio).map(item => <button type="button" key={item.name} className={`chart-row${current?.topicName === item.name ? ' selected' : ''}${isSmallSample(item.mentionCount) ? ' is-small-sample' : ''}`} aria-pressed={current?.topicName === item.name} aria-label={`${item.name} 언급 ${item.mentionCount}건 중 부정 ${item.negativeCount}건 · ${item.negativeRatio===null?'—':`${item.negativeRatio}%`}${isSmallSample(item.mentionCount) ? ` · ${SMALL_SAMPLE_LABEL}` : ''}`} onClick={() => selectTopic(item.name)}>
                      <span className="chart-name">{item.name}{['대기 줄', '주차'].includes(item.name) && <span className="scr02-risk">안전·혼잡 주의</span>}</span>
                      <span className="bar-track" aria-hidden="true"><span className="bar-negative" style={{ width: `${item.negativeRatio ?? 0}%` }} /><span className="bar-positive" style={{ width: `${item.positiveRatio ?? 0}%` }} /><span className="bar-other" style={{ width: `${item.otherRatio ?? 0}%` }} /></span>
                      <span className="chart-percent">{item.negativeRatio===null?'—':`${item.negativeRatio}%`}<small>{item.negativeCount}/{item.mentionCount}건</small>{isSmallSample(item.mentionCount) && <small className="sample-flag" title={smallSampleTitle(item.mentionCount)}>{SMALL_SAMPLE_LABEL}</small>}</span>
                      <span className="chart-tooltip" aria-hidden="true">{item.name} 언급 {item.mentionCount}건 중 부정 {item.negativeCount}건 · {item.negativeRatio===null?'—':`${item.negativeRatio}%`}<br />긍정 {item.positive ?? '미제공'}건 · 중립·기타 {item.other ?? '미확인'}건<br />전체 채널 기준 · 비율 반올림 표시</span>
                    </button>)}
                  </div>
                  <p className="chart-note">{p.chartNote}{p.topics.some(item => isSmallSample(item.mentionCount)) && ` · ${SMALL_SAMPLE_THRESHOLD}문장 미만 항목은 흐리게 표시합니다.`}</p>
                </section>
                <section className="problem-section" aria-label={p.issueTitle}>
                  <div className="problem-heading"><h3>{p.issueTitle} <span>{matching.length}</span></h3><span className="small-note">{p.issueSortNote}</span></div>
                  <div className="table-wrap"><table className="problem-table">
                    <thead><tr><th scope="col">세부 문제</th><th scope="col">운영 항목</th><th scope="col">부정 문장</th><th scope="col">항목 내 비중</th><th scope="col">과제 담기</th></tr></thead>
                    <tbody>{shown.map(issue => <tr key={keyOf(issue)} className={currentKey === keyOf(issue) ? 'selected' : ''} onClick={() => setIssueKey(keyOf(issue))}>
                      <td><button type="button" className="issue-button" aria-pressed={currentKey === keyOf(issue)} aria-label={`${issue.topicName} ${issue.name}`} onClick={() => setIssueKey(keyOf(issue))}>{issue.name}</button></td>
                      <td><span className="category-label">{issue.topicName}</span></td><td className="negative-count">{issue.negativeCount}건</td><td className="share-cell">{issue.shareRatio}%<small>{issue.negativeCount}/{p.topics.find(item => item.name === issue.topicName)?.mentionCount}건</small></td><td><button type="button" className={`scr02-add-task${saved.includes(keyOf(issue)) ? ' added' : ''}`} aria-label={`${issue.topicName} ${issue.name} 과제 담기`} aria-pressed={saved.includes(keyOf(issue))} disabled={basket.error || accountTasks.loading} onClick={event => { event.stopPropagation(); toggleIssueSaved(keyOf(issue)) }}>{saved.includes(keyOf(issue)) ? '✓ 담김' : '+ 과제 담기'}</button>{saveFailure?.key===keyOf(issue)&&<div className="analysis-save-error compact" role="alert"><span>{saveFailure.adding?'저장하지 못했어요.':'제거하지 못했어요.'}</span><button type="button" onClick={()=>persistTask(saveFailure.key,saveFailure.adding)}>다시 시도</button></div>}</td>
                    </tr>)}</tbody>
                  </table></div>
                  <div className="problem-foot"><span className="small-note">{p.issueFootNote}</span><button type="button" hidden={matching.length <= limit} className={`text-button${expanded ? ' expanded' : ''}`} aria-expanded={expanded} onClick={toggleExpanded}><span>{expanded ? p.collapseLabel : format(p.showAllLabel, { count: matching.length })}</span>{icon('down')}</button></div>
                </section>
              </div>
              <aside className="evidence-panel" aria-label={p.evidenceTitle}>
                <div className="evidence-heading"><div className="evidence-title-row"><h3>{p.evidenceTitle}</h3><span className="evidence-label">{icon('quote')}{p.evidenceBadge}</span></div><div className="selected-problem"><span className="category-label">{current?.topicName || ''}</span><strong>{current?.name || ''}</strong></div><p className="evidence-description">{current && format(p.evidenceDescriptionFormat, { topic: current.topicName, mentions: currentTopic?.mentionCount ?? '', negative: current.negativeCount })}</p></div>
                <div className="evidence-toolbar"><ReviewPageStatus total={(!user || isFreePlan(user)) ? (guestEvidence.data?.total ?? reviews.length) : reviews.length} page={reviewPage} pageSize={reviewPageSize} shown={pageReviews.length} limited={!user || isFreePlan(user)} /><select className="sort-select" aria-label="후기 정렬" value={sort} onChange={event => setSort(event.target.value)}><option value="relevance">{p.sortRelevanceLabel}</option><option value="recent">{p.sortRecentLabel}</option></select></div>
                {(!user || isFreePlan(user))&&guestEvidence.pending&&<p role="status" className="scr02-note">선택한 문제의 후기 근거를 불러오는 중입니다.</p>}
                {(!user || isFreePlan(user))&&guestEvidence.error&&<p role="alert" className="scr02-note">{guestEvidence.error} <button type="button" onClick={guestEvidence.reload}>다시 시도</button></p>}
                <div className="review-list" aria-live="polite" inert={(!user || isFreePlan(user))&&(guestEvidence.pending||!!guestEvidence.error)}><div className="review-group">{pageReviews.map(review => <article className="review" key={review.rank}>
                  <div className="review-meta"><div className="source">{review.source}<span className="source-id">{review.sourceId}</span></div>{needsLabelCheck(review) ? <span className="sentiment sentiment-check" title="저장된 분류는 부정이지만 문맥 분석에서는 부정 표현이 확인되지 않았습니다.">분류 확인 필요</span> : <span className="sentiment">{p.negativeBadgeLabel}</span>}</div>
                  <blockquote><ReviewHighlight highlights={review.highlights} text={review.content ?? `${review.textBefore || ''}${review.highlight || ''}${review.textAfter || ''}`} /></blockquote>
                  <div className="review-footer"><span>{review.date}</span><CopyCitation review={review} />{originalUrl(review.link) && <AppLink className="review-original" href={originalUrl(review.link)} target="_blank" rel="noopener noreferrer">{p.originalLabel}{icon('external')}</AppLink>}</div>
                </article>)}</div>{!reviews.length && !guestEvidence.pending && !guestEvidence.error && <p className="scr02-note">선택한 채널의 후기가 없습니다. 다른 채널을 선택해 주세요.</p>}</div>
                {(!user || isFreePlan(user)) && reviews.length >= 10 && reviewPage === reviewPageCount && <div className="representative-more"><button type="button" onClick={()=>setReviewInvitation(true)}>{user?'이용 범위 알아보기':'후기 더보기'} <span aria-hidden="true">→</span></button></div>}
                {reviewPageCount > 1 && <nav className="review-pagination" aria-label="방문 후기 페이지">
                  <button type="button" aria-label="이전 후기 페이지" disabled={reviewPage === 1} onClick={() => goReviewPage(reviewPage - 1)}>‹</button>
                  {Array.from({ length: reviewPageCount }, (_, index) => index + 1).map(page => <button type="button" key={page} aria-label={`후기 ${page}페이지`} aria-current={reviewPage === page ? 'page' : undefined} onClick={() => goReviewPage(page)}>{page}</button>)}
                  <button type="button" aria-label="다음 후기 페이지" disabled={reviewPage === reviewPageCount} onClick={() => goReviewPage(reviewPage + 1)}>›</button>
                </nav>}
                <div className="save-section"><button type="button" className="scr02-evidence-link" disabled={!current} onClick={() => onOpenEvidence?.({ topic: current.topicName, tag: current.name, channel, sentiment: '부정' })}>후기 근거 전체 보기(필터·원문) →</button><p className="save-context"><span>{p.saveContextLabel}</span><strong>{current && `${current.topicName} · ${current.name}`}</strong></p><button type="button" className={`button primary save-button${isSaved ? ' saved' : ''}`} disabled={!current || basket.error || accountTasks.loading} aria-pressed={isSaved} onClick={toggleSaved}>{icon('plus','icon-add')}{icon('check','icon-saved')}<span>{isSaved ? p.savedLabel : p.saveLabel}</span></button>{saveFailure?.key===currentKey&&<div className="analysis-save-error compact" role="alert"><span>{saveFailure.adding?'과제를 저장하지 못했어요.':'과제를 제거하지 못했어요.'} 서버 연결을 확인하고 다시 시도해 주세요.</span><button type="button" onClick={()=>persistTask(saveFailure.key,saveFailure.adding)}>다시 시도</button></div>}<p className="save-disclaimer">{isSaved ? p.savedNote : p.saveNote}</p></div>
              </aside>
            </div>
          </section>
          <p className="analysis-disclosure">{icon('info')}<span>{p.disclosure}</span></p>
        </div>
        {taskNotice && <TaskSavedNotice message={taskNotice} onClose={setTaskNotice} />}
        {taskInvitation && <WorkspaceInvitation variant="task" taskLabel={taskInvitation.replace('|',' · ')} error={taskError} onClose={()=>setTaskInvitation(null)} onAuthenticate={continueTaskAuth}/>}
        {reviewInvitation && <WorkspaceInvitation variant={isFreePlan(user)?"upgrade":"reviews"} onViewPlans={()=>navigate('/?screen=SCR_08')} onClose={()=>setReviewInvitation(false)} onAuthenticate={mode=>navigate(authUrl(mode,`/?screen=SCR_02&festival_id=${encodeURIComponent(festival_id || '')}&evidence=${encodeURIComponent(JSON.stringify({topic:current?.topicName,tag:current?.name,channel,sentiment:'부정'}))}`))}/>}

      </div>
    </div>
  )
}
