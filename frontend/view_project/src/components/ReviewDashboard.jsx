import React, { useEffect, useId, useRef, useState } from 'react'
import data from '../data/reviewDashboardData'
import './ReviewDashboard.css'

const pct = (a, b) => b > 0 ? (a / b * 100).toFixed(1) : '0.0'
const storageKey = 'festaview-lower-review-workspace-v1'
const issueKey = issue => `${issue.topicKey}|${issue.name}`
const allIssues = data.issues.map((issue, index) => ({ ...issue, key: issueKey(issue), reviews: issue.reviews.map((review, reviewIndex) => ({ ...review, code: `후기 ${String(47 + index * 3 + reviewIndex).padStart(3, '0')}` })) }))

function loadWorkspace() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey))
    return { tasks: Array.isArray(value?.tasks) ? value.tasks.filter(task => task && allIssues.some(issue => issue.key === task.key)) : [], note: typeof value?.note === 'string' ? value.note : '' }
  } catch { return { tasks: [], note: '' } }
}

const Icon = ({ name, prefix }) => <svg className="icon" aria-hidden="true"><use href={`#${prefix}-${name}`} /></svg>

const ReviewDashboard = () => {
  const id = useId().replaceAll(':', '')
  const [activeTopic, setActiveTopic] = useState('all')
  const [period, setPeriod] = useState('full')
  const [selectedKey, setSelectedKey] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [reviewSort, setReviewSort] = useState('default')
  const [workspace, setWorkspace] = useState(loadWorkspace)
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState('')
  const dialogRef = useRef(null)
  const toastTimer = useRef(null)
  const full = period === 'full'
  const total = full ? data.totalFull : data.totalEvent
  const negative = full ? data.negativeFull : data.negativeEvent
  const periodLabel = full ? data.periodFullLabel : data.periodEventLabel
  const periodRange = full ? data.periodFullRange : data.periodEventRange
  const catTotal = cat => full ? cat.total : cat.eventTotal
  const catNeg = cat => full ? cat.negative : cat.eventNegative
  const issueCount = issue => full ? issue.count : issue.eventCount
  const category = data.categories.find(cat => cat.topicKey === activeTopic)
  const mention = category ? catTotal(category) : total
  const selectedNegative = category ? catNeg(category) : negative
  const matching = allIssues.filter(issue => activeTopic === 'all' || issue.topicKey === activeTopic).sort((a, b) => issueCount(b) - issueCount(a))
  const selected = matching.find(issue => issue.key === selectedKey) || matching[0]
  const evidenceCategory = data.categories.find(cat => cat.topicKey === selected?.topicKey)
  const saved = workspace.tasks.some(task => task.key === selected?.key)
  const reviews = [...(selected?.reviews || [])].sort((a, b) => reviewSort === 'recent' ? b.date.localeCompare(a.date) : 0)

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(workspace)) } catch { /* 저장이 차단되어도 화면 안에서는 사용할 수 있습니다. */ }
  }, [workspace])

  useEffect(() => {
    if (modal && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal()
  }, [modal])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const notify = message => {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 3400)
  }
  const selectTopic = topic => { setActiveTopic(topic); setSelectedKey(''); setExpanded(false) }
  const closeModal = () => { dialogRef.current?.close(); setModal(null) }
  const saveTask = () => {
    if (!selected) return
    if (saved) { notify('이미 저장한 과제예요. 내 축제 작업실에서 확인하세요.'); return }
    setWorkspace(previous => ({ ...previous, tasks: [...previous.tasks, { key: selected.key, count: issueCount(selected), period }] }))
    notify(`${evidenceCategory.name} · ${selected.name} 과제를 작업실에 저장했어요.`)
  }
  const removeTask = key => {
    setWorkspace(previous => ({ ...previous, tasks: previous.tasks.filter(task => task.key !== key) }))
    notify('개선 과제를 삭제했어요.')
  }
  const firstCat = data.categories[0]
  const firstIssue = allIssues.find(issue => issue.topicKey === firstCat.topicKey)
  const modalTitle = modal?.type === 'tasks' ? '내 축제 작업실' : modal?.type === 'basis' ? '분석 수치의 기준' : modal?.type === 'review' ? '방문 후기 상세' : '축제 분석 이용 가이드'

  return (
    <div className="fv-review-dashboard">
      <div className="app">
        <svg className="icon-defs" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <symbol id={`${id}-check`} viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" /></symbol>
            <symbol id={`${id}-close`} viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></symbol>
            <symbol id={`${id}-plus`} viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></symbol>
            <symbol id={`${id}-down`} viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></symbol>
            <symbol id={`${id}-external`} viewBox="0 0 24 24"><path d="M14 4h6v6M20 4 10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></symbol>
          </defs>
        </svg>
        <header className="head">
          <div><h2 className="title">{data.title}</h2><p className="desc">{data.description}</p></div>
          <div className="head-actions">
            <label><span className="sr-only">분석 기간</span><select className="select" value={period} onChange={event => { setPeriod(event.target.value); setSelectedKey('') }}><option value="full">{data.periodFullLabel}</option><option value="event">{data.periodEventLabel}</option></select></label>
            <button type="button" className="btn" onClick={() => setModal({ type: 'guide' })}>이용 가이드</button>
            <button type="button" className="btn" onClick={() => setModal({ type: 'basis' })}>수치 기준</button>
            <button type="button" className="btn" onClick={() => setModal({ type: 'tasks' })}>내 축제 작업실 <span className="task-count">{workspace.tasks.length}</span></button>
          </div>
        </header>
        <section className="summary" aria-label="분석 요약">
          <div className="card"><p className="stat-label">분석 대상 후기</p><p className="stat-value">{total}<small>건</small></p><p className="stat-detail">{periodLabel} · {periodRange}</p></div>
          <div className="card"><p className="stat-label">{category ? `${category.name} 언급 후기 수` : '전체 항목 · 분석 대상 후기'}</p><p className="stat-value">{mention}<small>건</small></p><p className="stat-detail">전체 {total}건 중 <strong>{pct(mention, total)}%</strong></p></div>
          <div className="card"><p className="stat-label">{category ? `${category.name} 후기의 부정 비율` : '전체 후기의 부정 비율'}</p><p className="stat-value negative">{pct(selectedNegative, mention)}<small>%</small><span className="stat-sub">긍정 {pct(mention - selectedNegative, mention)}%</span></p><p className="stat-detail">{category ? `${category.name} 언급 후기` : '전체 후기'} <strong>{mention}건</strong> 중 부정 <strong>{selectedNegative}건</strong></p></div>
        </section>
        <div className="tabs" role="group" aria-label="분석 항목 선택">
          {[{ topicKey: 'all', name: '전체' }, ...data.categories].map(cat => <button key={cat.topicKey} type="button" className={`analysis-tab${activeTopic === cat.topicKey ? ' active' : ''}`} aria-pressed={activeTopic === cat.topicKey} onClick={() => selectTopic(cat.topicKey)}>{cat.name}<span className="tab-count">{cat.topicKey === 'all' ? total : catTotal(cat)}</span></button>)}
        </div>
        <div className="layout">
          <div className="col">
            <section className="card" aria-label="항목별 부정 비율">
              <div className="card-head"><h3>항목별 부정 비율</h3><div className="legend"><span><i className="dot-negative" />부정</span><span><i className="dot-positive" />긍정</span></div></div>
              {[...data.categories].sort((a, b) => catNeg(b) / (catTotal(b) || 1) - catNeg(a) / (catTotal(a) || 1)).map(cat => {
                const t = catTotal(cat), n = catNeg(cat), p = pct(n, t)
                return <button key={cat.topicKey} type="button" className={`chart-row${activeTopic === cat.topicKey ? ' selected' : ''}`} aria-pressed={activeTopic === cat.topicKey} aria-label={`${cat.name}, 언급 후기 ${t}건 중 부정 ${n}건, ${p}퍼센트. 세부 문제 보기`} onClick={() => selectTopic(cat.topicKey)}>
                  <span className="chart-name">{cat.name}</span><span className="bar-track" aria-hidden="true"><span className="bar-negative" style={{ width: `${p}%` }} /><span className="bar-positive" style={{ width: `${100 - Number(p)}%` }} /></span><span className="chart-percent">{p}%</span><span className="chart-tooltip" aria-hidden="true"><strong>{cat.name} 언급 후기 {t}건</strong><br />부정 {n}건 ({p}%) · 긍정 {t - n}건 ({pct(t - n, t)}%)</span>
                </button>
              })}
            </section>
            <section className="card" aria-label="세부 문제">
              <div className="card-head"><h3>세부 문제<span className="count-badge">{matching.length}개</span></h3></div>
              <div className="table-wrap"><table><thead><tr><th scope="col">세부 문제</th><th scope="col">항목</th><th scope="col">부정 후기</th><th scope="col" style={{ textAlign: 'right' }}>항목 내 비중</th></tr></thead><tbody>
                {(expanded ? matching : matching.slice(0, 4)).map(issue => {
                  const cat = data.categories.find(c => c.topicKey === issue.topicKey)
                  return <tr key={issue.key} className={selected?.key === issue.key ? 'selected' : ''}><td><button type="button" className="issue-button" aria-pressed={selected?.key === issue.key} aria-label={`${cat.name} ${issue.name}, 부정 후기 ${issueCount(issue)}건, 근거 보기`} onClick={() => setSelectedKey(issue.key)}>{issue.name}</button></td><td><span className="category-label">{cat.name}</span></td><td className="negative-count">{issueCount(issue)}건</td><td className="share-cell">{pct(issueCount(issue), catTotal(cat))}%</td></tr>
                })}
              </tbody></table></div>
              {matching.length > 4 && <button type="button" className="more-btn" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? '접어 보기' : `전체 ${matching.length}개 보기`}<Icon prefix={id} name="down" /></button>}
            </section>
          </div>
          <section className="card" aria-label="근거 후기">
            <div className="card-head"><div><p className="evidence-kicker"><span className="category-label">{evidenceCategory?.name || '-'}</span></p><h3>{selected?.name || '선택된 문제가 없어요'}</h3><p className="evidence-desc">{selected && `${evidenceCategory.name} 언급 ${catTotal(evidenceCategory)}건 중 이 문제와 관련된 부정 후기 ${issueCount(selected)}건`}</p></div><select className="select" aria-label="후기 정렬" value={reviewSort} onChange={event => setReviewSort(event.target.value)}><option value="default">기본 순</option><option value="recent">최신순</option></select></div>
            {reviews.map(review => <article className="review" key={review.code}><div className="review-meta"><span className="source">{review.source}<span className="source-id">{review.code}</span></span><span className="sentiment">부정</span></div><blockquote>“{review.before}<mark>{review.highlight}</mark>{review.after}”</blockquote><div className="review-footer"><time dateTime={review.date.replaceAll('.', '-')}>{review.date}</time><button type="button" className="review-original" aria-label={`${review.code} 전체 내용 보기`} onClick={() => setModal({ type: 'review', review, category: evidenceCategory.name, problem: selected.name })}>후기 보기<Icon prefix={id} name="external" /></button></div></article>)}
            {!reviews.length && <div className="empty-state"><p>표시할 후기가 없어요.</p></div>}
            <div className="save-box"><p className="save-context">{selected && `${evidenceCategory.name} · ${selected.name}`}</p><button type="button" className={`save-btn${saved ? ' saved' : ''}`} disabled={!selected} aria-pressed={saved} onClick={saveTask}><Icon prefix={id} name={saved ? 'check' : 'plus'} />{saved ? '개선 과제에 추가됨' : '개선 과제로 추가'}</button><p className="save-disclaimer">{saved ? '내 축제 작업실에서 저장한 과제와 근거를 확인하세요.' : '연결된 후기 근거와 함께 내 축제 작업실에 저장됩니다.'}</p></div>
          </section>
        </div>
        <footer className="bottom-meta"><span>{data.footerNote}</span><span>마지막 분석 · {data.lastUpdated}</span></footer>
        <dialog ref={dialogRef} aria-labelledby={`${id}-dialog-title`} onCancel={event => { event.preventDefault(); closeModal() }} onClose={() => setModal(null)} onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeModal() } }}>
          <div className="dialog-header"><h2 id={`${id}-dialog-title`}>{modalTitle}</h2><button type="button" className="icon-button" aria-label="안내 닫기" onClick={closeModal}><Icon prefix={id} name="close" /></button></div>
          <div className="dialog-body">
            {modal?.type === 'guide' && <><ol><li><strong>문제가 많은 항목을 비교하세요.</strong><br />전체 분석에서 항목별 부정 비율을 비교하고, 탭이나 막대를 눌러 항목을 선택하세요.</li><li><strong>방문 후기에서 근거를 확인하세요.</strong><br />세부 문제를 선택하면 오른쪽에 관련 후기와 강조 문장이 표시됩니다.</li><li><strong>개선 과제로 저장하세요.</strong><br />선택한 문제와 후기 근거가 내 축제 작업실에 함께 저장됩니다.</li></ol><p className="dialog-note">{data.guideNote}</p></>}
            {modal?.type === 'basis' && <><h3>후기 수와 비율은 서로 다른 분모를 사용해요.</h3><ul><li><strong>항목 언급 비율</strong> = 해당 항목 언급 후기 ÷ 전체 분석 후기<br />{firstCat.name} 예시: {catTotal(firstCat)} ÷ {total} = {pct(catTotal(firstCat), total)}%</li><li><strong>항목 부정 비율</strong> = 해당 항목 부정 후기 ÷ 해당 항목 언급 후기<br />{firstCat.name} 예시: {catNeg(firstCat)} ÷ {catTotal(firstCat)} = {pct(catNeg(firstCat), catTotal(firstCat))}%</li><li><strong>문제의 항목 내 비중</strong> = 해당 문제 후기 ÷ 해당 항목 언급 후기<br />{firstCat.name} {firstIssue.name} 예시: {issueCount(firstIssue)} ÷ {catTotal(firstCat)} = {pct(issueCount(firstIssue), catTotal(firstCat))}%</li></ul><p>{data.periodFullLabel}의 후기 {data.totalFull}건 중 부정 {data.negativeFull}건, 긍정 {data.totalFull - data.negativeFull}건입니다. {data.periodEventLabel}의 후기는 {data.totalEvent}건 중 부정 {data.negativeEvent}건입니다.</p><p>한 후기는 여러 항목에 포함될 수 있으며, 부정 후기는 항목별 대표 세부 문제 하나에 배정했습니다.</p><p className="dialog-note">{data.periodFullLabel} {data.periodFullRange} / {data.periodEventLabel} {data.periodEventRange}<br />{data.basisNote}</p></>}
            {modal?.type === 'review' && <><p style={{ fontSize: 11, color: 'var(--muted)' }}>{modal.review.source} · {modal.review.date} · {modal.review.code}</p><h3 style={{ marginTop: 16 }}>{data.festivalName} 방문 후기</h3><p style={{ lineHeight: 2, color: 'var(--ink)' }}>“{modal.review.before}<mark>{modal.review.highlight}</mark>{modal.review.after}”</p><p style={{ marginTop: 18 }}><span className="category-label">{modal.category}</span> {modal.problem} <span className="sentiment">부정</span></p><p className="dialog-note">{data.reviewDetailNote}</p></>}
            {modal?.type === 'tasks' && <><p>{data.festivalName}의 개선 과제를 모아 두었어요.</p>{workspace.tasks.length ? <><ul className="task-list">{workspace.tasks.map(task => { const issue = allIssues.find(item => item.key === task.key); const cat = data.categories.find(item => item.topicKey === issue.topicKey); return <li key={task.key}><div className="task-content"><h3><span className="category-label">{cat.name}</span>{issue.name}</h3><p>연결된 부정 후기 {task.count}건 · {task.period === 'event' ? data.periodEventLabel : data.periodFullLabel}</p><p>방문 후기 근거 {issue.reviews.length}건 함께 저장됨</p></div><button type="button" className="task-remove" aria-label={`${cat.name} ${issue.name} 개선 과제 삭제`} onClick={() => removeTask(task.key)}>삭제</button></li> })}</ul><label className="task-note-label">개선 방향 메모<textarea value={workspace.note} placeholder="다음 축제에 반영할 방향을 자유롭게 적어 두세요." onChange={event => setWorkspace(previous => ({ ...previous, note: event.target.value }))} /></label><p style={{ fontSize: 10, marginTop: 6, color: 'var(--muted)' }}>메모는 입력 즉시 이 브라우저에 저장됩니다.</p></> : <div className="empty-state"><strong>아직 저장한 개선 과제가 없어요.</strong><p>분석 화면에서 세부 문제를 선택한 뒤<br />‘개선 과제로 추가’를 눌러 보세요.</p></div>}<p className="dialog-note">개선 과제와 메모는 현재 브라우저에만 저장돼요.</p></>}
          </div>
        </dialog>
        <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite"><Icon prefix={id} name="check" /><span>{toast}</span></div>
      </div>
    </div>
  )
}

export default ReviewDashboard

