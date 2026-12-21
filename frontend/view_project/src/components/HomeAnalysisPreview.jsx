import WorkspaceInvitation from './WorkspaceInvitation'
import { authUrl } from '../utils/authNavigation'
import { useAuth } from '../services/auth'
import { useNavigate } from 'react-router'
import useRetainedQuery from '../services/useRetainedQuery'
import DataRefreshFrame from '../components/DataRefreshFrame'
import HomeEvidencePanel from './HomeEvidencePanel'
import ReviewHighlight from './ReviewHighlight'
import AppLink from '../utils/AppLink'
import { useEffect, useId, useState } from 'react'
import defaults from '../data/homePreviewData'
import icons from '../data/homePreviewIcons'
import { getApi } from '../services/api'
import { isSmallSample, SMALL_SAMPLE_LABEL, smallSampleTitle } from '../utils/sampleSize'
import { enrichReviewHighlights, evidenceRank, needsLabelCheck } from '../services/reviewHighlights'
import './HomeAnalysisPreview.css'

const number = (value, digits = 0) => Number(value).toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
function Icon({ name, size = '' }) { return <svg className={`icon ${size}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icons[name] || icons.chart }} /> }
const categoryIcons = { CAT_PARKING: 'car', CAT_WAIT: 'users', CAT_FOOD: 'food', CAT_BOOTH: 'pin' }
export default function HomeAnalysisPreview({ data = defaults }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const id = useId()
  const [data_type, setDataType] = useState('실제')
  const [festivals, setFestivals] = useState([])
  const [festival_id, setFestivalId] = useState('')
  const [listError, setListError] = useState('')
  const [listLoading, setListLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [evidenceCategory, setEvidenceCategory] = useState(null)
  const [invitationCategory, setInvitationCategory] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    setListLoading(true); setListError('')
    getApi('/home/festivals', controller.signal).then(body => {
      setFestivals(body.data); setListLoading(false)
      setFestivalId(previous=>body.data.some(item=>item.festival_id===previous)?previous:body.data.find(item => item.data_type === '실제')?.festival_id || body.data[0]?.festival_id || '')
      if (!body.data.length) setListLoading(false)
    }).catch(e => { if(e.name !== 'AbortError') { setListError(e.message); setListLoading(false) } })
    return () => controller.abort()
  }, [retry])
  const query=useRetainedQuery(festival_id ? JSON.stringify([festival_id,retry,user?.user_id || null]) : null, async signal=>{
    const base=`/festivals/${encodeURIComponent(festival_id)}`
    const optional=promise=>promise.catch(e=>{if(e.name==='AbortError')throw e;return null})
    const summary=await getApi(`/home${base}/summary`,signal)
    if(!user)return {summary,review:null,festival:festivals.find(item=>item.festival_id===festival_id)}
    const terms=await optional(getApi(`${base}/terms?sentiment=${encodeURIComponent('부정')}&limit=1`,signal))
    // 대표 인용: 가장 많이 나온 부정 표현이 실제로 들어간 부정 후기 중 가장 뚜렷한 문장
    const top=terms?.data?.[0]
    let pool=[]
    if(top){
      const found=await optional(getApi(`${base}/terms/reviews?${new URLSearchParams({term:top.term,polarity:'부정',sentiment:'부정',limit:'10'})}`,signal))
      pool=(found?.data||[]).map(row=>({...row,analysis_score:row.sentiment_score}))
    }
    if(!pool.length){
      const peek=await optional(getApi(`${base}/reviews?sentiment=${encodeURIComponent('부정')}&limit=10`,signal))
      pool=(await enrichReviewHighlights(peek?.data||[],signal)).filter(row=>!needsLabelCheck(row))
    }
    const review=pool.map((row,order)=>({row,order})).sort((a,b)=>evidenceRank(a.row)-evidenceRank(b.row)||a.order-b.order)[0]?.row||null
    return {summary,review,festival:festivals.find(item=>item.festival_id===festival_id)}
  })
  const result=query.data?.summary || null, review=query.data?.review || null
  const loading=listLoading || query.pending, error=listError || query.error
  const displayFestival=query.data?.festival
  const festival = festivals.find(item => item.festival_id === festival_id)
  const available = festivals.filter(item => item.data_type === data_type)
  const changeType = value => { setDataType(value); setEvidenceCategory(null); setFestivalId(festivals.find(item => item.data_type === value)?.festival_id || '') }
  return <><div className="fv-home-preview" id="analysis-preview"><div className="analysis-wrap"><div className="container"><section aria-labelledby={`${id}-title`}>
    <div className="section-heading"><div><h2 id={`${id}-title`}>{data.sectionTitle}</h2><p>{data.sectionDescription}</p></div><span className="section-aside"><Icon name="chart" size="sm" />{data.asideText}</span></div>
    <div className="preview-shell" aria-busy={loading}>
      <div className="filter-bar">
        <fieldset className="dataset-field"><legend className="field-label">데이터 구분</legend><div className="dataset-switch">{['실제','가상'].map(value => <label className="dataset-option" key={value}><input type="radio" name={`${id}-type`} checked={data_type === value} onChange={() => changeType(value)} disabled={!festivals.length} /><span>{value === '실제' ? '실제 데이터' : '가상 축제 데모'}</span></label>)}</div></fieldset>
        <div><label className="field-label" htmlFor={`${id}-festival`}>축제 선택</label><div className="select-wrap"><select id={`${id}-festival`} value={festival_id} disabled={!available.length} onChange={event => { setFestivalId(event.target.value); setEvidenceCategory(null) }}>{available.length ? available.map(item => <option key={item.festival_id} value={item.festival_id}>{item.name}</option>) : <option value="">선택 가능한 축제 없음</option>}</select><Icon name="down" /></div></div>
        <div><label className="field-label" htmlFor={`${id}-year`}>수집 연도</label><div className="select-wrap"><select id={`${id}-year`} disabled value="all"><option value="all">{festival?.years_covered || '전체 수집 기간'}</option></select><Icon name="down" /></div></div>
      </div>
      <DataRefreshFrame pending={!!result && loading} error={result ? error : ''} onRetry={()=>setRetry(value=>value+1)}>
      <div className="data-scope"><span className="badge badge-purple">{displayFestival?.data_type || data_type} 데이터</span><p>{displayFestival ? `${displayFestival.name} · ${displayFestival.analysis_period || '전체 수집 기간'} · 전체 기간` : '축제 목록을 확인하고 있습니다.'}</p></div>
      {loading && !result && <p className="fv-first-data-load" role="status">자료를 불러오는 중입니다.</p>}
      {error && !result && <div className="data-scope" role="alert">{error}<button className="text-link" type="button" onClick={() => setRetry(value => value + 1)}>다시 시도</button></div>}
      {!loading && !error && !festival && <p className="data-scope">등록된 축제가 없습니다.</p>}
      {result && <>
        <div className="metrics" role="group" aria-label="분석 자료 현황">
          <div className="metric"><p className="metric-label">분석 문장 수</p><div className="metric-bottom"><strong className="metric-value">{number(result.overall.total)}<span className="unit">문장</span></strong><span className="metric-caption">선택 축제 전체 기간</span></div></div>
          <div className="metric"><p className="metric-label">공식 문서 등록 수</p><div className="metric-bottom"><strong className="metric-value">{number(displayFestival?.official_doc_count || 0)}<span className="unit">건</span></strong></div></div>
          <div className="metric metric-negative"><p className="metric-label">전체 부정 문장 비율</p><div className="metric-bottom"><strong className="metric-value">{number(result.overall.negative_pct,1)}<span className="unit">%</span></strong><span className="metric-caption">전체 {number(result.overall.total)}문장 중 {number(result.overall.negative)}문장</span></div></div>
        </div>
        <div className="operation-grid">{[...result.categories].sort((a,b) => b.negative_pct-a.negative_pct).map(item => <article className={`operation-card${isSmallSample(item.total) ? ' is-small-sample' : ''}`} key={item.category_id}>
          <div className="operation-top"><div className="operation-title"><Icon name={categoryIcons[item.category_id]} /><h3>{item.category_name}</h3></div><span className="operation-badges">{isSmallSample(item.total) && <span className="badge badge-sample" title={smallSampleTitle(item.total)}>{SMALL_SAMPLE_LABEL}</span>}{['CAT_WAIT','CAT_PARKING'].includes(item.category_id) && <span className="badge badge-warning">안전·혼잡</span>}</span></div>
          <div className="operation-rate"><strong className="rate-number">{number(item.negative_pct,1)}<small>%</small></strong><span className="rate-label">부정 문장 비율</span></div>
          <div className="rate-track" title={`전체 ${item.total}문장 중 부정 ${item.negative}문장 (${item.negative_pct}%)`}><div className="rate-fill" style={{width:`${item.negative_pct}%`}} /></div>
          <p className="operation-count">부정 {number(item.negative)}문장 · 전체 {number(item.total)}문장</p>
          <button className="operation-link" type="button" disabled={loading || !!error} onClick={()=>user ? setEvidenceCategory(item) : setInvitationCategory(item)}><span>후기 근거 보기</span><Icon name="chevron" size="xs" /></button>
        </article>)}</div>
        <div className="evidence-peek"><Icon name="quote" /><div className="evidence-peek-copy"><p className="evidence-peek-label">{user && review ? `${review.source} · ${review.tag_name || '태그 미분류'}` : '후기 근거 미리보기'}</p><p className="evidence-peek-text">{!user ? '후기 근거는 회원가입·로그인 후 확인할 수 있어요.' : review?.content ? <ReviewHighlight text={review.content} highlights={review.highlights} /> : '표시할 부정 후기 미리보기가 없습니다.'}</p></div></div>
        <div className="preview-footer"><p className="analysis-caution"><Icon name="info" size="xs" /><span>{data.cautionLine1}<br />{data.cautionLine2}</span></p><AppLink className="button button-primary" href={`?screen=SCR_02&festival_id=${encodeURIComponent(displayFestival?.festival_id || festival_id)}`}>상세 분석 보기<Icon name="arrow" size="sm" /></AppLink></div>
      </>}
      </DataRefreshFrame>
    </div>
  </section></div></div></div>
  {invitationCategory && !user && <WorkspaceInvitation variant="reviews" onClose={()=>setInvitationCategory(null)} onAuthenticate={mode=>navigate(authUrl(mode,`/?screen=SCR_02&festival_id=${encodeURIComponent(festival_id)}&evidence=${encodeURIComponent(JSON.stringify({topic:invitationCategory.category_name,tag:'전체',sentiment:'전체',channel:'전체'}))}`))}/>}
  {user && evidenceCategory && <HomeEvidencePanel key={`${festival_id}-${evidenceCategory.category_id}`} festivalId={festival_id} category={evidenceCategory} onClose={()=>setEvidenceCategory(null)}/>}
  </>
}
