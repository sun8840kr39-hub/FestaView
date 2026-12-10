import { useEffect, useRef, useState } from 'react'
import { actualSummary, channels, filterSentences, ratio, sampleSentences, sentiments, summarize, tagDefinitions, topics } from '../data/analysisModel'
import { buildReviewIssues, buildStrengths } from '../data/planningInsights'
import '../components/OperationsAnalysis.css'
import './UnifiedAnalysis.css'

const STORAGE = 'festaview-analysis-v3-shortlist'
function readShortlist() {
  try { const value = JSON.parse(localStorage.getItem(STORAGE)); return Array.isArray(value) ? value.filter(item => typeof item?.key === 'string' && typeof item?.topic === 'string' && typeof item?.tag === 'string') : [] } catch { return [] }
}
function Dialog({ title, children, onClose, sheet = false }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} className={`fv-dialog${sheet ? ' fv-sheet' : ''}`} aria-label={title} onCancel={event => { event.preventDefault(); onClose() }} onClose={onClose}>
    <header><div><span className="eyebrow">FestaView</span><h2>{title}</h2></div><button className="close-button" type="button" aria-label="닫기" onClick={onClose}>×</button></header>{children}
  </dialog>
}
function SentimentBar({ rows }) {
  const summary = summarize(rows)
  return <span className="bar-track" aria-hidden="true">{sentiments.map((sentiment, index) => <span key={sentiment} className={`segment segment-${index}`} style={{ width: `${summary.total ? summary[sentiment] * 100 / summary.total : 0}%` }} />)}</span>
}
function Metric({ label, value, unit, detail, negative }) {
  return <div className="unified-metric"><span>{label}</span><p className={negative ? 'negative-value' : ''}>{value}<small>{unit}</small></p><span>{detail}</span></div>
}
function EvidenceSheet({ initial, baseRows, onClose, onLogin }) {
  const [filters, setFilters] = useState(initial)
  const [sort, setSort] = useState('default')
  const matching = filterSentences(baseRows, filters).sort((a, b) => sort === 'recent' ? b.date.localeCompare(a.date) : a.id.localeCompare(b.id))
  const definitions = tagDefinitions.filter(item => filters.topic === '전체' || item.topic === filters.topic)
  return <Dialog title="후기 분석 근거" sheet onClose={onClose}>
    <p className="source-notice">화면 시연용 문장입니다. 실제 방문객 후기와 원문 URL은 연결되지 않았습니다.</p>
    <div className="sheet-filters">
      <label>운영 항목<select value={filters.topic} onChange={event => setFilters({ ...filters, topic: event.target.value, tag: '전체' })}>{['전체', ...topics].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>세부 태그<select value={filters.tag} onChange={event => setFilters({ ...filters, tag: event.target.value })}>{['전체', ...new Set(definitions.map(item => item.tag))].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>감성<select value={filters.sentiment} onChange={event => setFilters({ ...filters, sentiment: event.target.value })}>{['전체', ...sentiments].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>수집 채널<select value={filters.channel} onChange={event => setFilters({ ...filters, channel: event.target.value })}>{['전체', ...channels].map(value => <option key={value}>{value}</option>)}</select></label>
    </div>
    <div className="panel-toolbar"><span>매칭 문장 <b>{matching.length}개</b></span><label>정렬 <select value={sort} onChange={event => setSort(event.target.value)}><option value="default">문장 ID순</option><option value="recent">최신순</option></select></label></div>
    {matching.length ? matching.slice(0, 10).map(row => <article className="sentence-card" key={row.id}>
      <div><span>{row.channel} · {row.date}</span><span className={`tone tone-${sentiments.indexOf(row.sentiment)}`}>{row.sentiment}</span></div>
      <p><mark>{row.text}</mark></p><small>{row.reviewId} · {row.id}</small><footer>{row.topic} / {row.tag}<span>시연 문장 · 원문 없음</span></footer>
    </article>) : <div className="empty-message">선택한 조건에 맞는 문장이 없어요. 필터를 변경해 보세요.</div>}
    {matching.length > 10 && <div className="login-callout"><strong>비로그인 근거 미리보기는 10개 문장까지 제공됩니다.</strong><p>추가 열람은 로그인 연결 후 제공할 예정입니다.</p><button className="primary-button" onClick={onLogin}>로그인 안내</button></div>}
    <p className="caption">상위 화면의 분석 기간을 적용합니다. 패널을 닫아도 분석 화면의 선택과 스크롤 위치는 유지됩니다.</p>
  </Dialog>
}
function ActualOverview() {
  return <>
    <div className="source-notice">팀 산출물 요약(2026.12.08~09)에 명시된 실제 수치입니다. 축제별·채널별 원본 문장과 API 응답은 아직 연결하지 않았습니다.</div>
    <section className="metric-strip" aria-label="상주 실제 데이터 요약"><Metric label="정제 후 방문객 후기" value={actualSummary.reviews} unit="건" detail="홍보·뉴스 제거 후 후기 기준" /><Metric label="분석 문장 수" value={actualSummary.sentences} unit="개" detail="실제 상주 축제 3건 통합" /><Metric label="전체 부정 문장 비율" value={actualSummary.negativeRatio} unit="%" negative detail="긍정·중립 세부 수치는 집계 파일 연결 후 표시" /></section>
    <section className="actual-grid"><div className="surface-card"><h2>운영 항목별 부정 비율</h2><p className="caption">각 항목 문장 중 부정 문장 비율</p>{actualSummary.topics.map(item => <div className="actual-row" key={item.name}><span>{item.name}</span><span className="actual-track"><i style={{ width: `${item.ratio}%` }} /></span><strong>{item.ratio}%</strong></div>)}<p className="caption">항목별 문장 수와 긍정·중립 분포는 원본 집계 파일이 필요합니다. 나머지 구간을 긍정으로 표시하지 않습니다.</p></div>
    <div className="surface-card"><h2>채널별 자료 현황</h2><p className="caption">소표본 채널은 비율과 문장 수를 함께 확인하세요.</p><table className="actual-table"><thead><tr><th>채널</th><th>문장 수</th><th>부정 비율</th></tr></thead><tbody>{actualSummary.channels.map(item => <tr key={item.name}><td>{item.name}</td><td>{item.count === null ? '미제공' : `${item.count}개`}</td><td>{item.ratio}%</td></tr>)}</tbody></table><p className="caption">카페·지도 채널은 표본이 작아 채널 전체의 일반적인 평가로 해석할 수 없습니다.</p></div></section>
    <section className="surface-card data-pending"><span className="eyebrow">데이터 연결 대기</span><h2>세부 태그와 실제 후기 근거는 원본 연결 후 제공됩니다.</h2><p>필요 자료: sangju_merged_analysis_sentences.csv, sangju_merged_analysis_summary.json, API_SPEC.md</p><p className="caption">통합 DB 674문장과 MySQL reviews 667건은 집계 단위·적재 버전 확인이 필요하므로 화면의 분모로 혼용하지 않습니다.</p></section>
  </>
}
export default function UnifiedAnalysis({ openRequest }) {
  const [dataset, setDataset] = useState('sample')
  const [period, setPeriod] = useState('full')
  const [channel, setChannel] = useState('전체')
  const [topic, setTopic] = useState('전체')
  const [selected, setSelected] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [issueSort, setIssueSort] = useState('safety')
  const [shortlist, setShortlist] = useState(readShortlist)
  const [overlay, setOverlay] = useState({ request: openRequest, type: null })
  const [evidence, setEvidence] = useState(null)
  const [evidenceLogin, setEvidenceLogin] = useState(false)
  const panel = overlay.request === openRequest ? overlay.type : openRequest?.type
  const openPanel = type => setOverlay({ request: openRequest, type })
  const closePanel = () => openPanel(null)
  const periodRows = filterSentences(sampleSentences, { period })
  const rows = filterSentences(periodRows, { channel })
  const summary = summarize(rows)
  const issues = buildReviewIssues(rows, topic, issueSort)
  const current = issues.find(item => item.key === selected) || issues[0]
  const currentRows = current ? filterSentences(rows, current) : []
  const negativeRows = currentRows.filter(row => row.sentiment === '부정')
  const previewRows = (negativeRows.length ? negativeRows : currentRows).slice(0, 3)
  const rankings = topics.map(name => ({ name, summary: summarize(rows.filter(row => row.topic === name)) })).filter(item => item.summary.total).sort((a, b) => ratio(b.summary['부정'], b.summary.total) - ratio(a.summary['부정'], a.summary.total))
  useEffect(() => { try { localStorage.setItem(STORAGE, JSON.stringify(shortlist)) } catch { /* 저장소가 차단되어도 현재 선택은 유지합니다. */ } }, [shortlist])
  const chooseTopic = value => { setTopic(value); setSelected(null); setExpanded(false) }
  const reset = () => { setPeriod('full'); setChannel('전체'); chooseTopic('전체') }
  const openEvidence = (item, sentiment = '전체') => setEvidence({ topic: item?.topic || topic, tag: item?.tag || '전체', sentiment, channel })
  const isSaved = current && shortlist.some(item => item.key === current.key)
  const toggleShortlist = () => { if (current) setShortlist(previous => previous.some(item => item.key === current.key) ? previous.filter(item => item.key !== current.key) : [...previous, { key: current.key, topic: current.topic, tag: current.tag, evidenceIds: negativeRows.map(row => row.id), dataset: 'UI_SAMPLE_01', period, channel }]) }
  const strengths = buildStrengths(rows, topic)
  return <div className="fv-unified fv-operations"><div className="app">
    <div className="unified-heading"><div><span className="eyebrow">홈 / 축제 분석</span><h1>축제 분석</h1><p>방문 후기에서 안전·민원 검토 이슈를 찾고, 제안서와 운영계획에 쓸 근거를 확인하세요.</p></div><button className="outline-button" onClick={() => openPanel('tasks')}>검토 이슈 보관함 <b>{shortlist.length}</b></button></div>
    <div className="unified-filters"><div><label>분석 데이터<select value={dataset} onChange={event => { setDataset(event.target.value); reset() }}><optgroup label="화면 시연용"><option value="sample">한빛 강변 봄꽃축제 · UI 예시</option></optgroup><optgroup label="실제 자료 요약"><option value="actual">상주 실제 축제 3건 통합</option></optgroup></select></label>{dataset === 'sample' && <label>분석 기간<select value={period} onChange={event => { setPeriod(event.target.value); setSelected(null) }}><option value="full">2025.04.12 – 2025.04.14</option>{[12, 13, 14].map(day => <option key={day} value={`2025-04-${day}`}>2025.04.{day}</option>)}</select></label>}</div><span className="data-badge">{dataset === 'sample' ? '화면 시연용 · 실제 데이터 아님' : '실제 자료 · 통합 집계 요약'}</span></div>
    {dataset === 'actual' ? <ActualOverview /> : <>
      <p className="source-notice">팀의 한빛 축제 원본 데이터는 연결 전입니다. 아래 48개 문장은 필터와 화면 구성을 확인하기 위한 별도 예시입니다.</p>
      <section className="metric-strip planning-metrics" aria-label="분석 핵심 지표" aria-live="polite"><Metric label="유효 후기" value={summary.reviews} unit="건" detail="시연 예시 · 선택 기간·채널 기준" /><Metric label="분석 문장" value={summary.total} unit="개" detail="문장별 항목·대표 태그·감성 분류" /><Metric label="연결 공식 문서" value="—" detail="자료 미연결 · 문서 대조는 작업실에서" /><Metric label="전체 부정 문장 비율" value={ratio(summary['부정'], summary.total)} unit="%" negative detail={`부정 ${summary['부정']}개 / 전체 ${summary.total}개`} /></section>
      <section className="overall-sentiment surface-card"><div><h2>전체 감성 분포</h2><p className="caption">선택한 기간·채널의 전체 문장 기준</p></div><div><SentimentBar rows={rows} /><div className="distribution-legend">{sentiments.map((value, index) => <span key={value}><i className={`swatch swatch-${index}`} />{value} {summary[value]}개 · {ratio(summary[value], summary.total)}%</span>)}</div></div></section>
      <div className="channel-section"><div className="section-heading"><h2>수집 채널</h2><button className="text-button" onClick={reset}>필터 초기화 ↺</button></div><div className="channel-tabs" role="group" aria-label="수집 채널 선택">{['전체', ...channels].map(value => <button key={value} aria-pressed={channel === value} className={channel === value ? 'active' : ''} onClick={() => { setChannel(value); setSelected(null) }}>{value}<span>{filterSentences(periodRows, { channel: value }).length}개</span></button>)}</div></div>
      <section className="risk-strip"><div><span className="eyebrow">우선 확인</span><strong>{rankings[0] ? `${rankings[0].name} · 부정 ${ratio(rankings[0].summary['부정'], rankings[0].summary.total)}%` : '표본 없음'}</strong></div><p>부정 비율 순으로 확인하세요. 주차·대기 줄의 안전·혼잡 언급은 근거 확인이 필요하며, 사고 발생을 뜻하지 않습니다.</p><button className="outline-button" onClick={() => openPanel('basis')}>분석 기준 ⓘ</button></section>
      <div className="section-heading"><h2>운영 항목 분석</h2><span className="caption">항목 → 세부 태그 → 후기 근거</span></div>
      <section className="analysis" aria-label="운영 항목 분석"><div className="analysis-tabs" role="group" aria-label="운영 항목 선택">{['전체', ...topics].map(value => <button key={value} className={`analysis-tab${topic === value ? ' active' : ''}`} aria-pressed={topic === value} onClick={() => chooseTopic(value)}>{value}<span className="tab-count">{filterSentences(rows, { topic: value }).length}</span></button>)}<span className="tab-hint">항목을 선택해 자세히 살펴보세요</span></div>
        <div className="analysis-columns"><div className="analysis-left"><section className="chart-section"><div className="subheading"><h3>운영 항목별 감성 분포</h3><span className="caption">오른쪽 수치는 부정 비율</span></div><div className="chart-axis"><span>0%</span><span>50%</span><span>100%</span></div><div className="chart-rows">{rankings.map(({ name, summary: item }) => <button key={name} className={`chart-row${topic === name ? ' selected' : ''}`} aria-pressed={topic === name} onClick={() => chooseTopic(name)}><span className="chart-name">{name}<small>부정 {item['부정']} / 전체 {item.total}개</small>{(name === '주차' || name === '대기 줄') && <em>안전·혼잡 검토</em>}</span><SentimentBar rows={rows.filter(row => row.topic === name)} /><span className="chart-percent">{ratio(item['부정'], item.total)}%</span><span className="chart-tooltip">{name} · {item.total}개 문장<br />부정 {item['부정']} · 긍정 {item['긍정']} · 중립 {item['중립']}</span></button>)}</div><p className="chart-note">각 항목 문장을 분모로 계산합니다. 마우스 또는 키보드 포커스로 상세 수치를 확인하세요.</p></section>
        <section className="problem-section"><div className="problem-heading"><h3>{topic === '전체' ? '안전·민원 검토 이슈' : `${topic} 세부 검토 이슈`} <span>{issues.length}</span></h3><label className="issue-sort">정렬 <select aria-label="이슈 정렬" value={issueSort} onChange={event => setIssueSort(event.target.value)}><option value="safety">안전·혼잡 먼저</option><option value="count">부정 문장 많은 순</option></select></label></div><div className="table-wrap"><table className="problem-table"><thead><tr><th>검토 이슈 / 확인할 운영계획</th><th>항목·태그</th><th>근거 문장</th><th>항목 내 비율</th></tr></thead><tbody>{(expanded ? issues : issues.slice(0, 5)).map(item => <tr key={item.key} className={current?.key === item.key ? 'selected' : ''} onClick={() => setSelected(item.key)}><td><button className="issue-button" aria-pressed={current?.key === item.key} onClick={() => setSelected(item.key)}>{item.title}</button><span className={`issue-group${item.group === '안전·혼잡' ? ' safety' : ''}`}>{item.group}</span><small className="plan-check">{item.check}</small></td><td><span className="category-label">{item.topic}</span><small className="tag-label">{item.tag}</small></td><td className="negative-count">{item.negative}개</td><td>{item.share}%</td></tr>)}</tbody></table></div>{!issues.length && <p className="empty-message">선택한 조건에서 부정 근거 문장이 있는 검토 이슈가 없어요.</p>}<div className="problem-foot"><span className="small-note">태그 부정 문장 ÷ 해당 항목 전체 문장</span>{issues.length > 5 && <button className="text-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? '접기' : `전체 ${issues.length}개 보기`}</button>}</div></section></div>
        <aside className="evidence-panel"><div className="evidence-heading"><div className="evidence-title-row"><h3>방문 후기 근거</h3><span className="caption">화면 시연용 문장</span></div><div className="selected-problem"><span className="category-label">{current?.topic || '항목 없음'}</span><strong>{current?.title || '선택된 검토 이슈 없음'}</strong></div><p className="evidence-description">해당 태그 {currentRows.length}개 문장 중 부정 {negativeRows.length}개</p></div>{current && <div className="planning-check"><span>운영계획에서 확인할 사항</span><p>{current.check}</p><small>태그 기반 검토 안내 · 문서 대조 결과가 아닙니다.</small></div>}<div className="review-list">{previewRows.map(row => <article className="review" key={row.id}><div className="review-meta"><span className="source">{row.channel}<small>{row.reviewId}</small></span><span className={`tone tone-${sentiments.indexOf(row.sentiment)}`}>{row.sentiment}</span></div><blockquote><mark>{row.text}</mark></blockquote><div className="review-footer"><time>{row.date}</time><button className="text-button" onClick={() => openEvidence(current, row.sentiment)}>근거 자세히 보기 ↗</button></div></article>)}{!previewRows.length && <p className="empty-message">표시할 근거 문장이 없어요.</p>}</div><div className="save-section"><p className="save-context">{current ? `${current.topic} · ${current.tag}` : '태그를 선택하세요'}</p><button className="button primary save-button" disabled={!current} onClick={() => openEvidence(current)}>후기 근거 전체 보기</button><button className="shortlist-button" disabled={!current} aria-pressed={Boolean(isSaved)} onClick={toggleShortlist}>{isSaved ? '✓ 검토 이슈 보관됨 · 취소' : '+ 검토 이슈로 보관'}</button><p className="save-disclaimer">현재 브라우저에만 보관됩니다. 프로젝트 저장은 작업실 연결 후 가능합니다.</p></div></aside></div>
      </section>
      <section className="strengths-section" aria-label="유지·확대할 긍정 경험"><div className="section-heading"><div><span className="eyebrow">유지할 강점</span><h2>유지·확대할 긍정 경험</h2></div><span className="caption">현재 기간·채널·항목의 긍정 문장 기준</span></div><div className="strength-grid">{strengths.map(card => <article className="surface-card strength-card" key={card.topic}><div className="strength-heading"><h3>{card.topic}</h3><span className="tone tone-1">긍정 {card.count}개 / 전체 {card.total}개</span></div>{card.count ? <><p className="strength-ratio">긍정 비율 <b>{card.share}%</b></p>{card.examples.map(row => <blockquote key={row.id}>“{row.text}”<small>{row.channel} · {row.date}</small></blockquote>)}<div className="keyword-chips">{card.tags.map(tag => <span key={tag}>{tag}</span>)}</div></> : <p className="empty-message">이 조건에서 확인된 긍정 문장이 없어요.</p>}<button className="text-button" disabled={!card.count} onClick={() => openEvidence({ topic: card.topic, tag: '전체' }, '긍정')}>긍정 근거 보기 →</button></article>)}</div><p className="caption strength-note">후기의 긍정 반응을 보여줍니다. 방문객 증가·재방문율·실제 사업 성과를 측정한 값은 아닙니다.</p></section>
      <p className="analysis-disclosure">ⓘ 문장 1개 = 운영 항목 1개 · 대표 태그 1개 · 감성 1개. 모든 집계는 동일한 시연 문장 목록에서 계산합니다.</p>
      <section className="workspace-callout"><div><span className="eyebrow">다음 단계</span><h2>선택한 이슈를 제안서·운영계획의 근거로</h2><p>작업실에서 공식 자료와 대조한 뒤, 입찰 제안·운영계획·사후평가 초안에 활용하세요.</p>{current && <span className="handoff-context">선택 이슈: {current.topic} · {current.tag} / {period === 'full' ? '전체 분석 기간' : period} / {channel}</span>}</div><button className="primary-button" onClick={() => openPanel('tasks')}>작업실에서 검토하기 →</button></section>
    </>}
    <footer className="unified-footer">FestaView · 문장 단위 운영 분석<span>{dataset === 'sample' ? 'UI 시연 예시 · 팀 DB 미연결' : '팀 산출물 요약 · 실제 문장 미연결'}</span></footer>
    {evidence && <EvidenceSheet initial={evidence} baseRows={periodRows} onClose={() => setEvidence(null)} onLogin={() => setEvidenceLogin(true)} />}
    {evidenceLogin && <Dialog title="로그인 연결 안내" onClose={() => setEvidenceLogin(false)}><p>실제 로그인·회원가입은 아직 연결되지 않았습니다. 인증 API 연결 후 선택한 필터와 근거 패널로 돌아오도록 구현할 예정입니다.</p><button className="primary-button" onClick={() => setEvidenceLogin(false)}>후기 근거로 돌아가기</button></Dialog>}
    {panel && <Dialog title={panel === 'tasks' ? '검토 이슈 보관함' : panel === 'basis' ? '분석 기준' : '이용 가이드'} onClose={closePanel}>
      {panel === 'tasks' ? <><p>이 목록은 현재 브라우저에 보관한 시연용 이슈입니다. 실제 프로젝트에 저장된 과제가 아닙니다.</p>{current && dataset === 'sample' && <div className="handoff-preview"><strong>작업실로 전달할 선택 내용</strong><p>한빛 UI 예시 · {period === 'full' ? '2025.04.12 – 2025.04.14' : period} · {channel}</p><p>{current.topic} / {current.tag} · 부정 근거 {current.negative}개</p><small>로그인·프로젝트 API 연결 전이므로 아직 전송하거나 프로젝트에 저장하지 않습니다.</small></div>}{shortlist.length ? <ul className="shortlist">{shortlist.map(item => <li key={item.key}><span>{item.topic} · {item.tag}<small>연결 문장 {item.evidenceIds?.length || 0}개 · UI 시연 예시</small></span><button className="text-button" onClick={() => setShortlist(previous => previous.filter(row => row.key !== item.key))}>제거</button></li>)}</ul> : <p className="empty-message">보관한 이슈가 없어요. 세부 태그를 선택하고 검토 이슈로 보관해 보세요.</p>}<div className="source-notice">작업실 연결 흐름: 로그인 → 프로젝트 선택·생성 → 공식 자료 등록 → 문서·후기 대조 → 개선 과제·AI 초안. 현재는 로그인·프로젝트 API 연결 전입니다.</div></> : <><p>선택한 기간과 채널에 속한 문장을 항목별로 비교하고, 세부 태그와 후기 근거를 확인하세요.</p><ul><li>전체 부정 비율 = 부정 문장 ÷ 선택 기간·채널 전체 문장</li><li>항목 부정 비율 = 해당 항목 부정 문장 ÷ 해당 항목 전체 문장</li><li>태그 항목 내 비율 = 해당 태그 부정 문장 ÷ 해당 항목 전체 문장</li><li>긍정·부정·중립을 각각 집계하며 중립을 긍정에 합치지 않습니다.</li><li>한 문장에는 하나의 항목·대표 태그·감성만 부여합니다.</li><li>안전·혼잡 우선 표시는 태그에 따른 검토 순서입니다. 사고 발생 확률이나 실제 민원 접수 건수가 아닙니다.</li></ul><p className="caption">정제·이중 부정 분류는 백엔드 분석 결과를 연결할 예정입니다. 프론트에서 문장의 실제 감성을 판정하지 않습니다.</p></>}
      <button className="primary-button" onClick={closePanel}>확인</button>
    </Dialog>}
  </div></div>
}
