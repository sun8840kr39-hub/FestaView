import ContextTaskList from '../components/ContextTaskList'
import { useAnalysisBasketSnapshot, connectProjectTasks, disconnectProjectTask, selectedEvidenceRequests } from '../services/analysisBasket'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '../services/auth'
import { workspaceApi, comparisonTasks, readWorkroom, loadWorkspaceComparison } from '../services/workspace'
import AppLink from '../utils/AppLink'
import './WorkspacePage.css'

export default function WorkspacePage() {
  const { user } = useAuth()
  const basketText = useAnalysisBasketSnapshot()
  const baskets = JSON.parse(basketText)
  const location = useLocation()
  const navigate = useNavigate()
  const project_id = new URLSearchParams(location.search).get('project_id')
  const [projects, setProjects] = useState(null)
  const [festivals, setFestivals] = useState([])
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState('')
  const [festival_id, setFestival] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      workspaceApi(`/projects?user_id=${encodeURIComponent(user.user_id)}`, { signal: controller.signal }),
      workspaceApi('/festivals', { signal: controller.signal }),
    ]).then(([list, festivals]) => { setError(''); setProjects(list.data); setFestivals(festivals.data) })
      .catch(error => { if (!controller.signal.aborted) setError(error.message) })
    return () => controller.abort()
  }, [user.user_id, retry])
  const project = projects?.find(item => item.project_id === project_id)
  const openProject = (id, connect = false) => navigate(`/?screen=SCR_05&project_id=${encodeURIComponent(id)}${connect ? '&connect=1' : ''}`)
  const createProject = async event => {
    event.preventDefault()
    if (busy || !title.trim() || !festival_id) return
    setBusy(true); setError('')
    try {
      const result = await workspaceApi('/projects', { method: 'POST', body: { user_id: user.user_id, festival_id, title: title.trim() } })
      const festival = festivals.find(item => item.festival_id === festival_id)
      setProjects(previous => [{ ...result.data, festival_name: festival.name }, ...previous])
      setCreating(false); setTitle(''); openProject(result.data.project_id)
    } catch (error) { setError(error.message) } finally { setBusy(false) }
  }
  return <div className="fv-workroom">
    <header className="page-heading"><div><h1>내 축제 작업실</h1><p>방문객 후기에서 찾은 개선 과제를 검토하고 기획에 반영하세요.</p></div>
      <button className="btn primary" onClick={() => setCreating(value => !value)}>＋ 새 프로젝트</button></header>
    <ContextTaskList />
    {error && <p className="wr-error" role="alert">{error} <button className="text-button" onClick={() => setRetry(value => value + 1)}>다시 시도</button></p>}
    {creating && <form className="panel wr-create" onSubmit={createProject} aria-label="새 프로젝트 생성">
      <h2>새 프로젝트</h2><label>프로젝트 이름<input required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} placeholder="예: 상주곶감축제 운영계획 검토" /></label>
      <label>축제<select required value={festival_id} onChange={event => setFestival(event.target.value)}><option value="">축제를 선택하세요</option>{festivals.map(item => <option key={item.festival_id} value={item.festival_id}>{item.name}</option>)}</select></label>
      <div className="wr-actions"><button type="button" className="btn" disabled={busy} onClick={() => setCreating(false)}>취소</button><button className="btn primary" disabled={busy || !projects}>{busy ? '만드는 중…' : '프로젝트 만들기'}</button></div>
    </form>}
    {!project_id && festivals.some(festival => baskets[festival.festival_id]?.length) && <section className="panel wr-saved-basket" aria-label="분석에서 담은 과제">
      <h2>분석에서 담은 과제</h2><p>담은 과제를 사용할 프로젝트에 직접 연결하세요. 초안에 포함할 과제는 연결 후 선택할 수 있습니다.</p>
      {festivals.filter(festival => baskets[festival.festival_id]?.length).map(festival => <div className="wr-basket-row" key={festival.festival_id}>
        <div><h3>{festival.name} <span className="badge">{baskets[festival.festival_id].length}개</span></h3><ul>{baskets[festival.festival_id].map(issue => <li key={issue}>{issue.replace('|', ' · ')}</li>)}</ul></div>
        <div className="wr-actions">{projects?.filter(project => project.festival_id === festival.festival_id).map(project => <button className="btn" key={project.project_id} onClick={() => openProject(project.project_id, true)}>{project.title}에 연결 →</button>)}<button className="btn primary" onClick={() => { setFestival(festival.festival_id); setCreating(true) }}>이 축제로 새 프로젝트</button></div>
      </div>)}
    </section>}
    {!projects ? <p role="status">프로젝트를 불러오는 중입니다.</p> : project_id ? project ? <>
      <div className="wr-projectbar"><button className="text-button" onClick={() => navigate('/?screen=SCR_04')}>← 프로젝트 목록</button><label><span className="sr-only">프로젝트 전환</span><select value={project_id} onChange={event => openProject(event.target.value)}>{projects.map(item => <option key={item.project_id} value={item.project_id}>{item.title}</option>)}</select></label></div>
      <Workroom key={`${user.user_id}:${project_id}`} project={project} user={user} />
    </> : <section className="panel empty-state"><h2>내 프로젝트 목록에서 프로젝트를 선택해 주세요.</h2><button className="btn" onClick={() => navigate('/?screen=SCR_04')}>프로젝트 목록으로</button></section> : <>
      <div className="wr-list-heading"><h2>내 프로젝트 <span>{projects.length}</span></h2></div>
      {projects.length ? <div className="wr-project-grid">{projects.map(item => <button className="panel wr-project-card" key={item.project_id} onClick={() => openProject(item.project_id)}>
        <span className="badge">{item.stage}</span><h2>{item.title}</h2><p>{item.festival_name}</p><div className="wr-card-meta"><span>문서 {item.doc_count}건</span><span>연결 과제 {(readWorkroom(`festaview-workroom:${user.user_id}:${item.project_id}`).linked || []).length}개</span><span>개선 초안 {item.action_count || 0}건</span></div><small>{item.updated_at} 수정</small><span className="wr-card-arrow">작업실 열기 →</span>
      </button>)}</div> : <section className="panel empty-state"><h2>아직 만든 프로젝트가 없어요.</h2><p>축제를 선택하고 자료와 개선 과제를 한곳에 모아 보세요.</p><button className="btn primary" onClick={() => setCreating(true)}>첫 프로젝트 만들기</button></section>}
    </>}
  </div>
}

export function Workroom({ project, user }) {
  const basketText = useAnalysisBasketSnapshot()
  const location = useLocation()
  const [connecting, setConnecting] = useState(() => new URLSearchParams(location.search).get('connect') === '1')
  const [linkChoice, setLinkChoice] = useState([])
  const key = `festaview-workroom:${user.user_id}:${project.project_id}`
  const [work, setWork] = useState(() => {
    const saved = readWorkroom(key)
    return { linked: Array.isArray(saved.linked) ? saved.linked : [...new Set([...(Array.isArray(saved.selected) ? saved.selected : []), ...(Array.isArray(saved.importedAnalysis) ? saved.importedAnalysis : [])])], selected: Array.isArray(saved.selected) ? saved.selected : [], importedAnalysis: Array.isArray(saved.importedAnalysis) ? saved.importedAnalysis : [], statuses: saved.statuses || {}, draft: typeof saved.draft === 'string' ? saved.draft : '', actionIds: saved.actionIds || {} }
  })
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const [step, setStep] = useState('compare')
  const [active, setActive] = useState('')
  const [filter, setFilter] = useState('전체')
  const [sort, setSort] = useState('count')
  const [docTitle, setDocTitle] = useState('')
  const [docText, setDocText] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const fileInput = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    loadWorkspaceComparison(project, controller.signal)
      .then(result => { setError(''); setData(result); setActive(previous => previous || comparisonTasks(result)[0]?.id || '') })
      .catch(error => { if (!controller.signal.aborted) setError(error.message) })
    return () => controller.abort()
  }, [project.project_id, revision])
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(work)) } catch { setNotice('브라우저 저장 공간이 부족해 편집 내용은 현재 화면에서만 유지됩니다.') } }, [key, work])
  const allTasks = data ? comparisonTasks(data) : []
  const tasks = allTasks.filter(task => work.linked.includes(task.id))
  const savedKeys = JSON.parse(basketText)[project.festival_id] || []
  const candidates = allTasks.filter(task => savedKeys.includes(`${task.category_name}|${task.name}`))
  const selected = tasks.filter(task => work.selected.includes(task.id))
  const task = tasks.find(task => task.id === active) || tasks[0]
  const visible = tasks.filter(task => filter === '전체' || (work.statuses[task.id] || '검토 전') === filter).sort((a, b) => sort === 'count' ? b.count - a.count : sort === 'category' ? a.category_name.localeCompare(b.category_name, 'ko') : (work.statuses[a.id] || '검토 전').localeCompare(work.statuses[b.id] || '검토 전', 'ko'))
  const toggle = id => setWork(previous => ({ ...previous, selected: previous.selected.includes(id) ? previous.selected.filter(value => value !== id) : [...previous.selected, id] }))
  const importTasks = () => { setLinkChoice([]); setConnecting(true) }
  const confirmLinks = () => {
    const ids = linkChoice.filter(id => candidates.some(task => task.id === id))
    setWork(previous => connectProjectTasks(previous, ids))
    setNotice(`${ids.length}개 과제를 이 프로젝트에 연결했습니다. 이번 초안에 포함할 과제를 체크해 주세요.`)
    setConnecting(false); setLinkChoice([])
  }
  const upload = async event => {
    event.preventDefault()
    if (locked.current || (!file && !docText.trim())) return
    if (file && (!/\.(pdf|hwpx|txt)$/i.test(file.name) || file.size > 10 * 1024 * 1024)) { setError('PDF·HWPX·TXT 파일을 10MB 이하로 선택해 주세요.'); return }
    locked.current = true; setBusy(true); setError(''); setNotice('')
    try {
      let options
      if (file) { const form = new FormData(); form.append('file', file); form.append('title', docTitle.trim() || file.name); options = { form } }
      else options = { body: { title: docTitle.trim() || '직접 입력한 운영 자료', text: docText.trim() } }
      const result = await workspaceApi(`/projects/${encodeURIComponent(project.project_id)}/docs`, { method: 'POST', ...options, timeout: 60000 })
      setNotice(`자료를 등록했습니다. ${result.saved_count}개 조항을 대조에 반영합니다.`); setRevision(value => value + 1); setStep('compare'); setFile(null); setDocText(''); if (fileInput.current) fileInput.current.value = ''
    } catch (error) { setError(error.message) } finally { locked.current = false; setBusy(false) }
  }
  const generate = async () => {
    if (locked.current || !selected.length) return
    if (work.draft && !window.confirm('새 초안으로 현재 편집 내용을 교체할까요? 필요한 내용은 먼저 복사하거나 저장해 주세요.')) return
    let requests
    try { requests = selectedEvidenceRequests(selected) } catch (error) { setError(error.message); return }
    locked.current = true; setBusy(true); setError(''); setNotice('')
    const sections = []; const failures = []
    for (const selection of requests) {
      const { category_id, tag_ids, review_ids, scopeKey } = selection
      try {
        const result = await workspaceApi(`/projects/${encodeURIComponent(project.project_id)}/actions/generate`, { method: 'POST', body: { category_id, tag_ids, review_ids, ...(work.actionIds[scopeKey] ? { action_id: work.actionIds[scopeKey] } : {}) }, timeout: 120000 })
        setWork(previous => ({ ...previous, actionIds: { ...previous.actionIds, [scopeKey]: result.action_id } }))
        if (!result.inputs?.selected_review_ids || result.inputs.selected_review_ids.length !== review_ids.length || !result.inputs.selected_review_ids.every(id => review_ids.includes(id))) throw new Error('선택 근거 기능이 반영된 백엔드 서버를 다시 실행해 주세요.')
        const draft = result.result
        sections.push(`${result.category_name} — ${draft.action_title}\n선택한 과제: ${selected.filter(task => task.category_id === category_id).map(task => task.name).join(', ')}\n활용한 후기: ${result.result.evidence_review_ids.join(', ')}\n\n■ 후기 근거\n${draft.issue_evidence}\n\n■ 보완 초안\n${draft.ai_draft}\n\n■ 개선 후보\n${(draft.improvement_candidates || []).map(item => `- ${item}`).join('\n')}\n\n■ 추가 확인 자료\n${(draft.extra_check_needed || []).map(item => `- ${item}`).join('\n')}`)
      } catch (error) { failures.push(error.message) }
    }
    if (sections.length) { setWork(previous => ({ ...previous, draft: `${project.festival_name} 개선 기획안 초안\n${project.title}\n\n${sections.join('\n\n────────────────\n\n')}` })); setStep('draft'); setNotice('초안을 생성했습니다. 내용을 검토·수정한 뒤 활용하세요.') }
    if (failures.length) setError(`일부 항목을 생성하지 못했습니다: ${failures.join(' / ')}`)
    locked.current = false; setBusy(false)
  }
  const copy = async () => { try { await navigator.clipboard.writeText(work.draft); setNotice('초안을 복사했습니다.') } catch { setError('복사하지 못했습니다. 초안 내용을 선택해 복사해 주세요.') } }
  const download = () => {
    const blob = new Blob(['\ufeff', work.draft], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${project.title.replace(/[\\/:*?"<>|]/g, '_')}_초안.txt`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const print = () => {
    const popup = window.open('', '_blank', 'width=840,height=900')
    if (!popup) { setError('PDF 저장을 위해 팝업을 허용해 주세요.'); return }
    popup.document.title = `${project.title} 초안`
    const style = popup.document.createElement('style'); style.textContent = '@page{size:A4;margin:20mm}body{font:14px/1.8 sans-serif;color:#25282f}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}'
    const pre = popup.document.createElement('pre'); pre.textContent = work.draft; popup.document.head.append(style); popup.document.body.append(pre); popup.print()
  }
  const steps = [['upload', '자료 등록'], ['compare', '기획서·후기 대조'], ['draft', '개선 기획안 초안']]
  return <>
    <div className="page-meta"><strong>{project.festival_name}</strong><span className="badge">{project.title}</span><small>과제 연결·검토 상태·편집 내용은 이 브라우저에 저장됩니다.</small></div>
    <div className="steps" aria-label="기획 작업 단계">{steps.map(([id, label], index) => <button key={id} className={`step${step === id ? ' active' : ''}`} aria-current={step === id ? 'step' : undefined} disabled={busy} onClick={() => setStep(id)}><span className="step-number">{index + 1}</span>{label}</button>)}</div>
    {error && <p className="wr-error" role="alert">{error} <button className="text-button" onClick={() => setRevision(value => value + 1)}>대조 결과 새로고침</button></p>}
    {notice && <p className="wr-notice" role="status">{notice}</p>}
    {connecting && <section className="panel wr-connect-panel" aria-label="담은 과제를 프로젝트에 연결">
      <div className="panel-heading"><div><h2>담은 과제 가져오기</h2><p className="heading-hint">{project.festival_name}에서 담은 과제 중 이 프로젝트에 연결할 항목을 선택하세요.</p></div></div>
      {!data ? <p role="status">과제를 불러오는 중입니다.</p> : candidates.length ? <div className="wr-connect-options">{candidates.map(task => <label key={task.id}>
        <input type="checkbox" disabled={busy || work.linked.includes(task.id)} checked={work.linked.includes(task.id) || linkChoice.includes(task.id)} onChange={event => setLinkChoice(previous => event.target.checked ? [...previous,task.id] : previous.filter(id => id !== task.id))} />
        <span><strong>{task.category_name} · {task.name}</strong><small>연결된 부정 후기 {task.count}건</small></span>{work.linked.includes(task.id) && <span className="badge">연결됨</span>}
      </label>)}</div> : <div className="empty-state"><p>이 축제에서 담은 과제가 없습니다. 다른 축제의 과제는 연결되지 않습니다.</p><AppLink className="btn" href={`/?screen=SCR_02&festival_id=${project.festival_id}`}>이 축제 분석에서 과제 담기</AppLink></div>}
      <div className="wr-actions"><button className="btn" disabled={busy} onClick={() => setConnecting(false)}>닫기</button><button className="btn primary" disabled={busy || !linkChoice.length} onClick={confirmLinks}>{linkChoice.length}개 과제 프로젝트에 연결</button></div>
    </section>}
    {step === 'upload' && <form className="panel wr-upload" onSubmit={upload}>
      <h2>공식 자료 등록</h2><p>제안요청서·과업지시서·운영계획서 등을 등록해 방문 후기와 대조하세요.</p>
      <label>자료 제목<input value={docTitle} maxLength={200} onChange={event => setDocTitle(event.target.value)} placeholder="등록할 자료의 제목" disabled={busy} /></label>
      <label className="wr-drop" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!busy) {setFile(event.dataTransfer.files[0] || null);setDocText('')} }}>파일 선택 또는 이곳에 끌어 놓기<input ref={fileInput} type="file" accept=".pdf,.hwpx,.txt" disabled={busy} onChange={event => {setFile(event.target.files[0] || null);setDocText('')}} /><small>PDF · HWPX · TXT / 최대 10MB</small>{file && <strong>{file.name}</strong>}</label>
      <label>또는 운영 내용 직접 입력<textarea rows={7} value={docText} disabled={busy} onChange={event => {setDocText(event.target.value);setFile(null);if(fileInput.current)fileInput.current.value=''}} placeholder="주차·대기 줄·먹거리·부스 운영 계획을 입력해 주세요." /></label>
      <small>등록 자료는 같은 축제의 다른 프로젝트 대조에도 활용됩니다.</small><div className="wr-actions"><button className="btn primary" disabled={busy || (!file && !docText.trim())}>{busy ? '자료를 등록하는 중…' : '자료 등록하고 대조하기'}</button></div>
    </form>}
    {step === 'compare' && (!data ? <p role="status">문서와 후기 근거를 불러오는 중입니다.</p> : <>
      <section className="panel"><div className="panel-heading"><div><h2>프로젝트에 연결한 과제 <span className="count-text">{tasks.length}</span></h2><p className="heading-hint">연결된 과제를 검토하고 이번 초안에 포함할 항목을 체크하세요.</p></div><button className="btn" onClick={importTasks}>담은 과제 가져오기</button></div>
        <div className="toolbar"><div className="filters">{['전체', '검토 전', '검토 중', '검토 완료'].map(value => <button className={`filter${filter === value ? ' active' : ''}`} aria-pressed={filter === value} key={value} onClick={() => setFilter(value)}>{value}</button>)}</div><select aria-label="과제 정렬" value={sort} onChange={event => setSort(event.target.value)}><option value="count">근거 후기 많은 순</option><option value="category">운영 항목순</option><option value="status">검토 상태순</option></select></div>
        <div className="table-scroll"><table className="task-table"><thead><tr><th><input type="checkbox" aria-label="현재 목록 모두 선택" checked={visible.length > 0 && visible.every(task => work.selected.includes(task.id))} onChange={event => setWork(previous => ({...previous, selected: event.target.checked ? [...new Set([...previous.selected, ...visible.map(task=>task.id)])] : previous.selected.filter(id=>!visible.some(task=>task.id===id))}))} /></th><th>운영 항목</th><th>개선 과제명</th><th>연결된 부정 후기 · 항목 내 비중</th><th>검토 상태</th><th>과제 관리</th></tr></thead><tbody>{visible.map(task => <tr key={task.id} className={task.id === active ? 'selected' : ''}><td><input type="checkbox" aria-label={`${task.category_name} ${task.name} 초안에 포함`} checked={work.selected.includes(task.id)} onChange={() => toggle(task.id)} /></td><td>{task.category_name}</td><td><button className="text-button" onClick={() => setActive(task.id)}>{task.name}</button></td><td><div className="evidence-label"><strong>{task.count}건</strong><span> / {task.total}건 · {task.percent}%</span></div><div className="mini-bar"><i style={{width:`${task.percent}%`}} /></div></td><td><select aria-label={`${task.category_name} ${task.name} 검토 상태`} value={work.statuses[task.id] || '검토 전'} onChange={event => setWork(previous => ({...previous, statuses:{...previous.statuses,[task.id]:event.target.value}}))}>{['검토 전','검토 중','검토 완료'].map(value=><option key={value}>{value}</option>)}</select></td><td><button className="text-button" onClick={() => setActive(task.id)}>보기 →</button><button className="text-button wr-unlink" disabled={busy} onClick={() => setWork(previous => disconnectProjectTask(previous,task.id))}>연결 해제</button></td></tr>)}</tbody></table></div>
        {!visible.length && <div className="empty-state"><p>{tasks.length ? '이 상태에 해당하는 과제가 없습니다.' : '아직 연결한 과제가 없습니다. 담은 과제를 가져와 프로젝트에 연결해 주세요.'}</p><button className="btn primary" onClick={importTasks}>담은 과제 가져오기</button><AppLink className="btn" href={`/?screen=SCR_02&festival_id=${project.festival_id}`}>축제 분석 보기</AppLink></div>}
      </section>
      {task && <section className="panel"><div className="panel-heading"><div><h2>기획서·후기 대조</h2><p className="heading-hint">{task.category_name} · {task.name}</p></div><span className="badge">부정 후기 {task.count}건 · {task.percent}%</span></div><div className="compare-columns"><div className="compare-column"><h3>공식 문서 운영 계획</h3>{task.clauses.length ? task.clauses.map((doc,index)=><div className="document-excerpt" key={doc.doc_id || index}><strong>{doc.title}</strong><blockquote>{doc.clause_summary}</blockquote><small>{doc.page_ref}</small></div>) : <div className="empty-state"><p>이 항목에 연결된 공식 자료가 없습니다.</p><button className="btn" onClick={() => setStep('upload')}>자료 등록하기</button></div>}</div><div className="compare-column"><h3>방문객 후기 근거</h3><ul className="quote-list">{task.reviews.map(review=><li key={review.review_id}><p>“{review.content}”</p><small>{review.source} · {review.created_at}</small></li>)}</ul>{!task.reviews.length && <p>현재 조회한 표본에 이 문제의 후기 문장이 없습니다.</p>}<AppLink className="text-button" href={`/?screen=SCR_02&festival_id=${project.festival_id}&evidence=${encodeURIComponent(JSON.stringify({topic:task.category_name,tag:task.name}))}`}>후기 근거 더 보기 →</AppLink></div></div><div className="gap-summary"><strong>검토 포인트</strong><span>{task.gap ? '방문객 불편과 관련된 운영 계획이 공식 자료에 있는지 확인하세요.' : '문서에 적힌 운영 계획이 실제 방문객 불편을 충분히 다루는지 검토하세요.'}</span></div></section>}
      <div className="wr-generation"><span>초안에 포함할 과제 <strong>{selected.length}개</strong><small>체크한 과제에 연결된 후기 근거만 사용해 초안을 작성합니다.</small></span><button className="btn primary" disabled={busy || !selected.length} onClick={generate}>{busy ? '초안을 작성하는 중…' : '선택한 과제로 초안 작성 →'}</button></div>
    </>)}
    {step === 'draft' && <section className="panel wr-draft"><div className="panel-heading"><div><h2>개선 기획안 초안</h2><p className="heading-hint">내용을 검토·수정한 후 제안서와 운영계획에 활용하세요.</p></div><div className="wr-actions"><button className="btn" disabled={busy || !selected.length} onClick={generate}>다시 작성</button>{work.draft && <><button className="btn" onClick={copy}>초안 복사</button><button className="btn" onClick={download}>TXT 저장</button><button className="btn" onClick={print}>인쇄·PDF 저장</button></>}</div></div>{work.draft ? <textarea aria-label="개선 기획안 초안 편집" value={work.draft} onChange={event => setWork(previous => ({...previous,draft:event.target.value}))} /> : <div className="empty-state"><h3>검토한 과제로 초안을 시작해 보세요.</h3><button className="btn" onClick={() => setStep('compare')}>개선 과제 검토하기</button></div>}<p className="wr-draft-note">생성 결과는 서버에 저장되며, 이 화면에서 수정한 내용은 현재 브라우저에 저장됩니다.</p></section>}
  </>
}
