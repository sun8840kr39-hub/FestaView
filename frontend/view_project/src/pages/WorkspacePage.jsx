import useProjectDraft from '../services/useProjectDraft'
import { useAccountTasks } from '../services/accountTasks'
import DataRefreshFrame from '../components/DataRefreshFrame'
import WorkspaceLoading from '../components/WorkspaceLoading'
import { readWorkspaceSnapshot, writeWorkspaceSnapshot } from '../services/workspaceSnapshots'
import WorkspaceEvidence from '../components/WorkspaceEvidence'
import ReviewHighlight from '../components/ReviewHighlight'
import ErrorState from '../components/ErrorState'
import ContextTaskList from '../components/ContextTaskList'
import { useAnalysisBasketSnapshot, connectProjectTasks, disconnectProjectTask, removeProjectTask, selectedEvidenceRequests } from '../services/analysisBasket'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '../services/auth'
import { workspaceApi, comparisonTasks, readWorkroom, loadWorkspaceComparison } from '../services/workspace'
import { collaborationApi } from '../services/collaboration'
import AppLink from '../utils/AppLink'
import './WorkspacePage.css'
import { getPlanAccess } from '../services/planAccess'

const DEFAULT_SETTINGS = {
  eventName: '',
  targetAudience: '',
  venue: '',
  purpose: '',
  keyGoals: '',
  constraints: '',
  draftScope: '',
  proposalLevel: '',
  evidenceStyle: '',
  documentStatus: '',
  documentNote: '',
}

const PROJECT_CONDITIONS = [
  {
    key: 'targetAudience',
    label: '행사 대상',
    description: '복수 선택할 수 있어요.',
    options: ['전 연령', '가족·어린이', '청년', '지역 주민', '관광객', '미정'],
    customLabel: '선택한 대상 수정·추가',
    customPlaceholder: '예: 반려동물 동반 방문객',
  },
  {
    key: 'purpose',
    label: '작성 목적',
    description: '이번 프로젝트에서 만들 문서의 용도예요.',
    options: ['운영계획서', '기획 제안서', '사후평가·개선안', '공모·입찰 제안서', '미정'],
    multiple: false,
  },
  {
    key: 'keyGoals',
    label: '중요 목표',
    description: '초안에서 우선 반영할 방향을 골라 주세요.',
    options: ['혼잡 완화', '안전 강화', '동선 개선', '편의시설 개선', '프로그램 만족도', '재방문 유도', '지역 상생', '미정'],
    customLabel: '선택한 목표 수정·추가',
    customPlaceholder: '예: 야간 프로그램 체류 시간 확대',
  },
  {
    key: 'constraints',
    label: '운영 제약 조건',
    description: '실행하기 어려운 조건도 함께 알려 주세요.',
    options: ['예산 제한', '인력 부족', '공간 제약', '주차 여건', '기상 변수', '운영 시간', '민원 가능성', '미정'],
    customLabel: '선택한 제약 수정·추가',
    customPlaceholder: '예: 총예산 9억 원, 4일 운영, 일 인력 180명, 상설 시설 설치 불가',
  },
]

const DRAFT_CONDITIONS = [
  {
    key: 'draftScope',
    label: '이번 초안의 범위',
    options: ['전체 개선안', '우선순위 과제 중심', '실행 가능 항목 중심', '미정'],
    multiple: false,
  },
  {
    key: 'proposalLevel',
    label: '제안 수준',
    options: ['빠르게 적용 가능', '중장기 검토 포함', '아이디어 중심', '미정'],
    multiple: false,
  },
  {
    key: 'evidenceStyle',
    label: '후기 근거 활용',
    options: ['후기 근거를 문장에 표시', '핵심 근거만 반영', '미정'],
    multiple: false,
  },
  {
    key: 'documentStatus',
    label: '자료 상태',
    options: ['기획서 등록 예정', '운영계획서 보유', '아직 자료 없음', '미정'],
    multiple: false,
  },
]

function splitConditionValues(value) {
  return typeof value === 'string'
    ? value.split(',').map(item => item.trim()).filter(Boolean)
    : []
}

function toggleConditionChoice(value, choice, multiple = true) {
  const current = splitConditionValues(value)
  if (!multiple) return current[0] === choice ? '' : choice

  if (choice === '미정') return current.includes('미정') ? '' : '미정'
  const withoutUndecided = current.filter(item => item !== '미정')
  return withoutUndecided.includes(choice)
    ? withoutUndecided.filter(item => item !== choice).join(', ')
    : [...withoutUndecided, choice].join(', ')
}

function displayCondition(value, fallback = '미정') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function cleanConditionSettings(settings) {
  return Object.fromEntries(Object.entries({ ...DEFAULT_SETTINGS, ...(settings || {}) }).map(([key, value]) => [
    key,
    typeof value === 'string' ? value.trim() : value,
  ]))
}

function festivalMeta(festival) {
  return [festival.category, festival.region].filter(Boolean).join(' · ') || '운영 후기 데이터'
}

function preferredOperationCategories(settings) {
  const selected = [settings.keyGoals, settings.constraints].join(', ')
  const categories = new Set()
  if (/혼잡 완화|동선 개선|주차 여건|안전 강화|민원 가능성/.test(selected)) {
    categories.add('주차')
    categories.add('대기 줄')
  }
  if (/편의시설 개선|공간 제약/.test(selected)) {
    categories.add('먹거리')
    categories.add('부스')
  }
  if (/프로그램 만족도/.test(selected)) categories.add('부스')
  if (/재방문 유도|지역 상생/.test(selected)) categories.add('먹거리')
  return [...categories]
}

function rankReferenceFestivals(festivals, summaries, settings) {
  const details = `${settings.eventName} ${settings.venue}`.toLowerCase()
  const preferredCategories = preferredOperationCategories(settings)

  return festivals.map(festival => {
    const summary = summaries[festival.festival_id]
    const categoryRows = summary?.categories || []
    const matchedCategories = categoryRows.filter(row => preferredCategories.includes(row.category_name) && row.total > 0)
    const reasons = []
    let score = 0

    if (festival.region && details.includes(festival.region.toLowerCase())) {
      score += 8
      reasons.push(`${festival.region} 지역 조건과 가까워요`)
    }
    if (festival.category && details.includes(festival.category.toLowerCase())) {
      score += 5
      reasons.push(`${festival.category} 유형과 비슷해요`)
    }
    if (matchedCategories.length) {
      score += 4 + matchedCategories.length
      reasons.push(`${matchedCategories.map(row => row.category_name).join('·')} 관련 후기 근거가 있어요`)
    }

    const reviewCount = Number(festival.valid_review_count || summary?.overall?.total || 0)
    if (!reasons.length) reasons.push(`운영 후기 근거 ${reviewCount.toLocaleString()}건을 확인할 수 있어요`)
    return { festival, score, reasons, reviewCount }
  }).sort((a, b) => b.score - a.score || b.reviewCount - a.reviewCount || a.festival.name.localeCompare(b.festival.name, 'ko'))
}

function parseAnalysisBaskets(snapshot) {
  try {
    const parsed = JSON.parse(snapshot)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

async function loadFestivalIssueOptions(festivalId, signal) {
  const summary = await workspaceApi(`/festivals/${encodeURIComponent(festivalId)}/summary`, { signal })
  return (summary.issues || []).map(issue => ({
    id: `${issue.category_id}:${issue.tag_id || 'untagged'}`,
    category_name: issue.category_name || '운영',
    name: issue.tag_name || '태그 미분류',
    count: Number(issue.negative) || 0,
  })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'))
}

function ChoiceChipGroup({
  id,
  label,
  description,
  options,
  value,
  onChange,
  multiple = true,
  customLabel,
  customPlaceholder,
  disabled = false,
}) {
  const selectedValues = splitConditionValues(value)
  return <fieldset className="wr-choice-group" disabled={disabled}>
    <legend>
      <span>{label}</span>
      {description && <small>{description}</small>}
    </legend>
    <div className="wr-choice-chips" aria-label={label}>
      {options.map(choice => {
        const selected = selectedValues.includes(choice)
        return <button
          key={choice}
          type="button"
          className={`wr-choice-chip${selected ? ' selected' : ''}`}
          aria-pressed={selected}
          onClick={() => onChange(toggleConditionChoice(value, choice, multiple))}
        >
          <span className="wr-choice-check" aria-hidden="true">{selected ? '✓' : ''}</span>
          {choice}
        </button>
      })}
    </div>
    {customLabel && <label className="wr-choice-custom" htmlFor={`${id}-custom`}>
      <span>{customLabel}</span>
      <input
        id={`${id}-custom`}
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={customPlaceholder}
      />
      <small>선택한 항목에 내용을 더하거나, 직접 입력할 수 있어요.</small>
    </label>}
  </fieldset>
}

function getWorkroomKey(userId, projectId) {
  return `festaview-workroom:${userId}:${projectId}`
}

function readSavedWork(userId, projectId, initialSettings = {}) {
  const saved = readWorkroom(getWorkroomKey(userId, projectId))
  return {
    linked: Array.isArray(saved.linked)
      ? saved.linked
      : [...new Set([
          ...(Array.isArray(saved.selected) ? saved.selected : []),
          ...(Array.isArray(saved.importedAnalysis) ? saved.importedAnalysis : []),
        ])],
    selected: Array.isArray(saved.selected) ? saved.selected : [],
    importedAnalysis: Array.isArray(saved.importedAnalysis) ? saved.importedAnalysis : [],
    statuses: saved.statuses || {},
    draft: typeof saved.draft === 'string' ? saved.draft : '',
    activeStep: ['upload', 'compare', 'draft'].includes(saved.activeStep) ? saved.activeStep : 'compare',
    actionIds: saved.actionIds || {},
    settings: { ...DEFAULT_SETTINGS, ...(initialSettings || {}), ...(saved.settings || {}) },
  }
}

export default function WorkspacePage({ guideOpen, onCloseGuide }) {
  const { user } = useAuth()
  const accountTasks = useAccountTasks()
  const [deletingBasketKey, setDeletingBasketKey] = useState('')
  const [basketDeleteError, setBasketDeleteError] = useState('')
  const basketDeleteLock = useRef(false)
  const basketText = useAnalysisBasketSnapshot()
  const baskets = parseAnalysisBaskets(basketText)
  const location = useLocation()
  const navigate = useNavigate()
  const project_id = new URLSearchParams(location.search).get('project_id')
  const listSnapshotKey = `list:${user.user_id}:${user.plan_type}:${user.subscription_mode || ''}`
  const [projects, setProjects] = useState(() => readWorkspaceSnapshot(listSnapshotKey)?.projects ?? null)
  const [refreshing, setRefreshing] = useState(false)
  const [loadFailure, setLoadFailure] = useState(null)
  const [festivals, setFestivals] = useState(() => readWorkspaceSnapshot(listSnapshotKey)?.festivals || [])
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [openProjectMenuId, setOpenProjectMenuId] = useState('')
  const [openBasketFestivalId, setOpenBasketFestivalId] = useState('')
  const [deletingProjectId, setDeletingProjectId] = useState('')
  const [documentProjectId, setDocumentProjectId] = useState('')
  const [projectQuery, setProjectQuery] = useState('')
  const [projectStage, setProjectStage] = useState('all')
  const [projectSort, setProjectSort] = useState('recent')

  // 3단계 새 프로젝트 위자드 상태
  const [wizardStep, setWizardStep] = useState(1)
  const [title, setTitle] = useState('')
  const [festival_id, setFestival] = useState('')
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [issueOptions, setIssueOptions] = useState([])
  const [loadingIssues, setLoadingIssues] = useState(false)
  const [selectedIssues, setSelectedIssues] = useState([])
  const [wizardNotice, setWizardNotice] = useState('')
  const [festivalSummaries, setFestivalSummaries] = useState({})
  const [loadingRecommendations, setLoadingRecommendations] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setRefreshing(true)
    Promise.all([
      workspaceApi(`/projects?user_id=${encodeURIComponent(user.user_id)}`, { signal: controller.signal }),
      workspaceApi('/festivals', { signal: controller.signal }),
    ]).then(([list, festivalList]) => {
      setError('')
      setLoadFailure(null)
      setProjects(list.data || [])
      setFestivals(festivalList.data || [])
    }).catch(err => {
      if (!controller.signal.aborted) { setError(err.message); setLoadFailure(err) }
    }).finally(() => { if (!controller.signal.aborted) setRefreshing(false) })
    return () => controller.abort()
  }, [user.user_id, retry])

  useEffect(() => {
    if (projects) writeWorkspaceSnapshot(listSnapshotKey, { projects, festivals })
  }, [listSnapshotKey, projects, festivals])

  useEffect(() => {
    if (!projects?.length) {
      setDocumentProjectId('')
      return
    }
    if (!projects.some(item => item.project_id === documentProjectId)) {
      setDocumentProjectId(projects[0].project_id)
    }
  }, [projects, documentProjectId])

  // 참고 축제의 후기에서 이슈를 직접 집계해, 프로젝트 생성 전에도 안전하게 선택한다.
  useEffect(() => {
    if (!festival_id) {
      setIssueOptions([])
      setSelectedIssues([])
      return
    }
    const controller = new AbortController()
    setLoadingIssues(true)
    const basketSnapshot = parseAnalysisBaskets(basketText)
    loadFestivalIssueOptions(festival_id, controller.signal)
      .then(result => {
        setIssueOptions(result)
        const savedKeys = basketSnapshot[festival_id] || []
        const matchedIds = result
          .filter(item => savedKeys.includes(`${item.category_name}|${item.name}`))
          .map(item => item.id)
        setSelectedIssues(previous => {
          const currentItems = new Set(result.map(item => item.id))
          const retained = previous.filter(id => currentItems.has(id))
          return retained.length ? retained : matchedIds
        })
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setIssueOptions([])
          setSelectedIssues([])
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingIssues(false)
      })
    return () => controller.abort()
  }, [festival_id, basketText])

  // 입력한 행사 조건과 실제 축제별 운영 후기 항목을 함께 비교해 참고 축제를 추천한다.
  useEffect(() => {
    if (!creating || wizardStep !== 2 || !festivals.length) return
    const controller = new AbortController()
    setLoadingRecommendations(true)
    Promise.all(festivals.map(async festival => {
      try {
        const summary = await workspaceApi(`/festivals/${encodeURIComponent(festival.festival_id)}/summary`, { signal: controller.signal })
        return [festival.festival_id, summary]
      } catch {
        return null
      }
    })).then(rows => {
      if (!controller.signal.aborted) {
        setFestivalSummaries(Object.fromEntries(rows.filter(Boolean)))
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingRecommendations(false)
    })
    return () => controller.abort()
  }, [creating, wizardStep, festivals])

  const project = projects?.find(item => item.project_id === project_id)
  const planType = String(user?.plan_type || 'PROJECT').toUpperCase()
  const { canUseProTools, isEnterprise } = getPlanAccess(user)
  const visibleProjects = [...(projects || [])]
    .filter(item => projectStage === 'all' || item.stage === projectStage)
    .filter(item => `${item.title} ${item.festival_name}`.toLowerCase().includes(projectQuery.trim().toLowerCase()))
    .sort((a, b) => projectSort === 'name'
      ? a.title.localeCompare(b.title, 'ko')
      : String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
  const openProject = (id, connect = false, openDocument = false) => {
    const search = new URLSearchParams({ screen: 'SCR_05', project_id: id })
    if (connect) search.set('connect', '1')
    if (openDocument) search.set('document', '1')
    navigate(`/?${search.toString()}`)
  }

  const deleteProject = async item => {
    if (deletingProjectId) return
    const confirmed = window.confirm(`“${item.title}” 프로젝트를 삭제할까요?\n등록한 문서와 연결된 과제도 함께 삭제되며 되돌릴 수 없습니다.`)
    if (!confirmed) return

    setDeletingProjectId(item.project_id)
    setError('')
    try {
      await workspaceApi(`/projects/${encodeURIComponent(item.project_id)}`, { method: 'DELETE' })
      try { localStorage.removeItem(getWorkroomKey(user.user_id, item.project_id)) } catch { /* 로컬 저장소 정리 실패는 무시 */ }
      setProjects(previous => (previous || []).filter(projectItem => projectItem.project_id !== item.project_id))
      setOpenProjectMenuId('')
    } catch (err) {
      setError(err.message)
    } finally {
      setDeletingProjectId('')
    }
  }

  const deleteBasketTask = async (festivalId, issue) => {
    if (basketDeleteLock.current || accountTasks.loading || busy) return
    if (!window.confirm(`“${issue.replace('|', ' · ')}” 과제를 담은 목록에서 삭제할까요?\n계정의 담은 과제 목록에서만 삭제됩니다. 이미 프로젝트에 연결한 과제와 작성한 초안은 유지됩니다.\n필요하면 축제 분석에서 다시 담을 수 있어요.`)) return
    basketDeleteLock.current = true
    setDeletingBasketKey(JSON.stringify([festivalId, issue])); setBasketDeleteError('')
    try {
      await accountTasks.remove({ kind: 'analysis', scope: festivalId, key: issue })
    } catch (err) {
      setBasketDeleteError(`과제를 삭제하지 못했습니다. ${err.message || '잠시 후 다시 시도해 주세요.'}`)
    } finally {
      basketDeleteLock.current = false; setDeletingBasketKey('')
    }
  }

  const savedFestivals = festivals.filter(festival => baskets[festival.festival_id]?.length)
  const totalSavedCount = savedFestivals.reduce((sum, f) => sum + baskets[f.festival_id].length, 0)

  const openWizard = (presetFestivalId = '') => {
    setWizardStep(1)
    setError('')
    setWizardNotice('')
    if (presetFestivalId) setFestival(presetFestivalId)
    setCreating(true)
  }

  useEffect(() => {
    if (project_id || creating) return
    const start = new URLSearchParams(location.search).get('start')
    if (start === '1') openWizard()
  }, [location.search, project_id])

  const toggleWizardIssue = id => {
    setSelectedIssues(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id])
  }

  const toggleAllWizardIssues = () => {
    const optionIds = issueOptions.map(issue => issue.id)

    setSelectedIssues(previous => {
      const allSelected = optionIds.length > 0 && optionIds.every(id => previous.includes(id))

      return allSelected
        ? previous.filter(id => !optionIds.includes(id))
        : [...new Set([...previous, ...optionIds])]
    })
  }

  const updateWizardSettings = (key, value) => setSettings(previous => ({ ...previous, [key]: value }))

  const moveWizardStep = nextStep => {
    if (nextStep > 1 && !title.trim()) {
      setWizardNotice('먼저 프로젝트 이름을 입력해 주세요.')
      return
    }
    if (nextStep > 2 && !festival_id) {
      setWizardNotice('참고할 데이터 축제를 선택해 주세요.')
      return
    }
    setWizardNotice('')
    setWizardStep(nextStep)
  }

  const createProject = async event => {
    event.preventDefault()
    if (busy || !title.trim() || !festival_id) return
    setBusy(true)
    setError('')
    try {
      const cleanSettings = cleanConditionSettings(settings)
      const result = await workspaceApi('/projects', {
        method: 'POST',
        body: {
          user_id: user.user_id,
          festival_id,
          title: title.trim(),
          purpose: cleanSettings.purpose,
          event_conditions: cleanSettings,
        },
      })
      const createdId = result.data.project_id
      const festival = festivals.find(item => item.festival_id === festival_id)
      const initialWork = readSavedWork(user.user_id, createdId)
      try {
        localStorage.setItem(
          getWorkroomKey(user.user_id, createdId),
          JSON.stringify({
            ...initialWork,
            linked: selectedIssues,
            selected: [],
            importedAnalysis: selectedIssues,
            settings: cleanSettings,
          })
        )
      } catch {
        // 저장 공간 부족 시에도 생성된 프로젝트 화면으로 이동
      }
      setProjects(previous => [{ ...result.data, festival_name: festival?.name || '' }, ...(previous || [])])
      setCreating(false)
      setWizardStep(1)
      setTitle('')
      setSettings(DEFAULT_SETTINGS)
      setFestival('')
      setIssueOptions([])
      setSelectedIssues([])
      setWizardNotice('')
      openProject(createdId)
    } catch (err) {
      // 프로젝트 생성/연결 실패 시 중복 프로젝트가 쌓이지 않도록 에러만 표시
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const selectedFestivalObj = festivals.find(item => item.festival_id === festival_id)
  const recommendedFestivals = rankReferenceFestivals(festivals, festivalSummaries, settings).slice(0, 3)
  const selectedIssueCount = issueOptions.filter(issue => selectedIssues.includes(issue.id)).length
  const allIssuesSelected =
    issueOptions.length > 0 && issueOptions.every(issue => selectedIssues.includes(issue.id))
  if (!projects && loadFailure) return <ErrorState compact error={loadFailure} onRetry={() => { setLoadFailure(null); setError(''); setRetry(value => value + 1) }} />
  return <div className="fv-workroom">
    {projects && <DataRefreshFrame pending={refreshing} error=""><span className="sr-only">프로젝트 목록 갱신</span></DataRefreshFrame>}
    {guideOpen && <div className="wr-help-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onCloseGuide() }}>
      <section className="wr-help-dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-guide-title">
        <button type="button" className="wr-help-close" aria-label="이용 안내 닫기" onClick={onCloseGuide}>×</button>
        <span className="wr-eyebrow">내 축제 작업실 이용 안내</span>
        <h2 id="workspace-guide-title">내 축제 작업실이란?</h2>
        <p className="wr-help-intro">우리 행사 조건과 참고 축제의 후기 속 운영 이슈를 연결해, 우리 행사에 맞는 운영 개선 초안을 만드는 공간입니다.</p>
        <h3 className="wr-help-section-title">이용 방법</h3>
        <ol className="wr-help-steps">
          <li><b>프로젝트 시작</b><span><strong>+ 새 프로젝트 시작</strong>에서 우리 행사 조건과 참고할 운영 이슈를 선택합니다.</span></li>
          <li><b>자료 등록·대조</b><span>운영계획서(PDF·HWPX·TXT)를 등록하거나 내용을 직접 입력해, 방문객 후기 근거와 비교합니다.</span></li>
          <li><b>초안 작성·저장</b><span>이번 초안에 포함할 과제만 골라 개선 초안을 만들고, 수정 후 복사하거나 TXT·인쇄/PDF로 저장합니다.</span></li>
        </ol>
        <section className="wr-help-note" aria-label="참고 사항"><h3>참고</h3><ul><li>축제 분석에서 담아 둔 과제는 작업실에서 프로젝트에 추가해 활용할 수 있습니다.</li><li>작업 중 선택한 과제, 행사 조건, 초안 내용은 현재 브라우저에 보관됩니다.</li></ul></section>
        <div className="wr-actions"><button type="button" className="btn primary" onClick={onCloseGuide}>이해했어요</button></div>
      </section>
    </div>}
    <header className="page-heading">
      <div>
        <h1>내 축제 작업실</h1>
        <p>우리 행사 조건과 후기 속 운영 이슈를 연결해, 실행 가능한 보완 초안을 만들어 보세요.</p>
      </div>
      {!creating && <div className="wr-heading-actions">
        {isEnterprise && <button type="button" className="btn wr-collaboration-button" onClick={() => navigate('/?screen=SCR_COLLAB')}>팀 작업공간</button>}
        <button className="btn primary" onClick={() => openWizard()}>
          ＋ 새 프로젝트 시작
        </button>
      </div>}
    </header>
    <ContextTaskList />
    {error && <p className="wr-error" role="alert">{error} <button className="text-button" onClick={() => setRetry(value => value + 1)}>다시 시도</button></p>}

    {!project_id && <section className="panel wr-guide-banner" aria-label="작업실 이용 안내">
        <div className="wr-guide-head">
          <strong>작업실 이용 흐름</strong>
        </div>
        <ol className="wr-guide-steps">
          <li><span className="wr-step-badge">1</span><div><strong>우리 행사 설정</strong><small>행사 방향과 운영 여건을 정합니다.</small></div></li>
          <li><span className="wr-step-badge">2</span><div><strong>참고 이슈 선택</strong><small>다른 축제를 복제하지 않고, 후기 속 운영 문제만 참고합니다.</small></div></li>
          <li><span className="wr-step-badge">3</span><div><strong>자료 대조·초안 작성</strong><small>내 자료와 선택 근거를 반영해 초안을 만듭니다.</small></div></li>
        </ol>
      </section>}

    {!project_id && <section className="panel wr-document-library" aria-labelledby="document-library-title">
      <div className="wr-section-top">
        <div>
          <h2 id="document-library-title">운영 자료 등록</h2>
          <p>운영 자료를 등록하고 실제 방문객 후기와 함께 살펴보며, 보완이 필요한 운영 이슈를 찾아보세요.</p>
        </div>
      </div>
      {projects?.length ? <div className="wr-document-library-start">
        <div className="wr-library-project-select">
          <label><span>자료를 등록할 프로젝트</span>
            <select value={documentProjectId} onChange={event => setDocumentProjectId(event.target.value)}>
              {projects.map(item => <option key={item.project_id} value={item.project_id}>{item.title} — 참고 축제: {item.festival_name} · 자료 {item.doc_count}건</option>)}
            </select>
          </label>
          <small>등록한 운영 자료는 선택한 프로젝트에만 연결돼요.</small>
        </div>
        <div className="wr-library-register-action"><button type="button" className="btn primary" disabled={!documentProjectId} onClick={() => openProject(documentProjectId, false, true)}>자료 등록</button></div>
      </div> : <div className="wr-library-empty"><p>프로젝트를 만든 뒤, 이곳에서 프로젝트별 공식 자료를 등록할 수 있어요.</p><button className="btn primary" onClick={() => openWizard()}>프로젝트 시작하기</button></div>}
    </section>}

   {creating && <div className="wr-wizard-backdrop" role="presentation">
  <div className="wr-wizard-layout" role="dialog" aria-modal="true" aria-label="새 프로젝트 작성">
  <div className="wr-wizard-close">
    <button
      type="button"
      className="btn"
      onClick={() => setCreating(false)}
    >
      작성창 닫기
    </button>
  </div>

  <form className="panel wr-create wr-wizard" onSubmit={createProject} aria-label="새 프로젝트 3단계 위자드">
      <div className="wr-wizard-head">
        <div>
          <span className="wr-eyebrow">새 프로젝트</span>
          <h2>우리 행사 조건부터 차근차근 설정해 볼까요?</h2>
          <p className="heading-hint">우리 행사와 참고 데이터는 분리해 저장하고, 선택한 후기 이슈만 근거로 활용합니다.</p>
        </div>
        <div className="wr-wizard-steps" aria-label="프로젝트 생성 단계">
          {[
            [1, '우리 프로젝트 설정'],
            [2, '참고 운영 이슈 선택'],
            [3, '자료·작성 조건 확인'],
          ].map(([stepNumber, stepLabel]) => <button
            key={stepNumber}
            type="button"
            className={`wr-wizard-step${wizardStep === stepNumber ? ' active' : ''}${wizardStep > stepNumber ? ' complete' : ''}`}
            aria-current={wizardStep === stepNumber ? 'step' : undefined}
            onClick={() => moveWizardStep(stepNumber)}
          >
            <span>{stepNumber}</span>{stepLabel}
          </button>)}
        </div>
      </div>

      {wizardNotice && <p className="wr-wizard-notice" role="status">{wizardNotice}</p>}

      {wizardStep === 1 && <div className="wr-wizard-pane">
        <div className="wr-scope-box wr-scope-mine">
          <span className="wr-scope-label">우리 행사</span>
          <div>
            <strong>실제로 기획·보완하려는 행사의 조건이에요.</strong>
            <small>아직 정하지 않은 값은 비워 두거나 직접 ‘미정’을 선택할 수 있어요.</small>
          </div>
        </div>
        <div className="wr-form-grid">
          <label className="wr-field-required">
            <span>프로젝트 이름 <em aria-hidden="true">*</em></span>
            <input required maxLength={200} value={title} onChange={event => { setTitle(event.target.value); setWizardNotice('') }} placeholder="예: 2027 광주 봄꽃축제 운영 보완" />
          </label>
          <label>
            우리 행사명
            <input maxLength={120} value={settings.eventName} onChange={event => updateWizardSettings('eventName', event.target.value)} placeholder="예: 2027 광주 봄꽃축제" />
          </label>
          <label>
            행사 장소
            <input maxLength={120} value={settings.venue} onChange={event => updateWizardSettings('venue', event.target.value)} placeholder="예: 강변 공원 일대" />
          </label>
        </div>
        <div className="wr-condition-grid">
          {PROJECT_CONDITIONS.map(condition => <ChoiceChipGroup
            key={condition.key}
            id={`project-${condition.key}`}
            {...condition}
            value={settings[condition.key]}
            onChange={value => updateWizardSettings(condition.key, value)}
          />)}
        </div>
        <div className="wr-actions">
          <button type="button" className="btn" onClick={() => setCreating(false)}>취소</button>
          <button type="button" className="btn primary" onClick={() => moveWizardStep(2)}>다음: 참고 이슈 선택 →</button>
        </div>
      </div>}

      {wizardStep === 2 && <div className="wr-wizard-pane">
        <div className="wr-scope-box wr-scope-ref">
          <span className="wr-scope-label">참고 데이터</span>
          <div>
            <strong>참고 축제의 운영 이슈만 가져옵니다.</strong>
            <small>축제의 기획안·브랜드·콘텐츠를 재사용하지 않고, 방문객 후기에서 확인된 운영 문제와 근거만 참고합니다.</small>
          </div>
        </div>
        <section className="wr-festival-recommendations" aria-labelledby="festival-recommendation-title">
          <div className="wr-festival-recommendation-head">
            <div>
              <span className="wr-scope-label">추천</span>
              <h3 id="festival-recommendation-title">입력한 조건과 비슷한 참고 축제</h3>
              <p>행사 장소·목표·제약과 축제별 지역·운영 후기 항목을 기준으로 추천해요.</p>
            </div>
            {loadingRecommendations && <small>추천 기준을 확인하는 중…</small>}
          </div>
          <div className="wr-recommendation-grid">
            {recommendedFestivals.map(({ festival, reasons }, index) => <button
              key={festival.festival_id}
              type="button"
              className={`wr-recommendation-card${festival_id === festival.festival_id ? ' selected' : ''}`}
              aria-pressed={festival_id === festival.festival_id}
              onClick={() => { setFestival(festival.festival_id); setSelectedIssues([]); setWizardNotice('') }}
            >
              <span>추천 {index + 1}</span>
              <strong>{festival.name}</strong>
              <small>{festivalMeta(festival)}</small>
              <em>{reasons[0]}</em>
            </button>)}
          </div>
        </section>
        <label className="wr-reference-select">
          <span>참고 데이터 축제 <small>추천 외 축제도 전체 목록에서 선택할 수 있어요.</small></span>
          <select required value={festival_id} onChange={event => { setFestival(event.target.value); setSelectedIssues([]); setWizardNotice('') }}>
            <option value="">후기 근거를 참고할 축제를 선택하세요</option>
            {recommendedFestivals.length > 0 && <optgroup label="추천 축제">
              {recommendedFestivals.map(({ festival }) => <option key={festival.festival_id} value={festival.festival_id}>추천 · {festival.name} — {festivalMeta(festival)}</option>)}
            </optgroup>}
            <optgroup label="전체 축제">
              {festivals.filter(item => !recommendedFestivals.some(recommendation => recommendation.festival.festival_id === item.festival_id)).map(item => <option key={item.festival_id} value={item.festival_id}>{item.name} — {festivalMeta(item)}</option>)}
            </optgroup>
          </select>
        </label>

        {festival_id && <div className="wr-selected-summary" aria-live="polite">
          <span>프로젝트에 연결할 과제</span>
          <strong>{selectedIssues.length}개 선택</strong>
          <small>초안에 실제로 포함할 과제는 작업실에서 한 번 더 고릅니다.</small>
        </div>}
{!festival_id ? (
  <p className="heading-hint">
    먼저 참고 데이터 축제를 선택하면 해당 축제에서 발견된 운영 이슈를 고를 수 있습니다.
  </p>
) : loadingIssues ? (
  <p className="wr-loading" role="status">
    참고 운영 이슈를 불러오는 중입니다.
  </p>
) : issueOptions.length ? (
  <div className="wr-issue-selection">
    <div className="wr-issue-selection-head">
      <label className="wr-select-all">
        <input
          type="checkbox"
          checked={allIssuesSelected}
          onChange={toggleAllWizardIssues}
        />
        <span>전체 선택</span>
      </label>

      <small>
        총 {issueOptions.length}개 중 {selectedIssueCount}개 선택
      </small>
    </div>

    <div
      className="wr-issue-list"
      role="group"
      aria-label="프로젝트에 연결할 운영 이슈"
    >
      {issueOptions.map(item => {
        const selected = selectedIssues.includes(item.id)

        return (
          <button
            key={item.id}
            type="button"
            className={`wr-issue-item${selected ? ' selected' : ''}`}
            aria-pressed={selected}
            onClick={() => toggleWizardIssue(item.id)}
          >
            <span className="wr-issue-check" aria-hidden="true">
              {selected ? '✓' : ''}
            </span>

            <span>
              <small>{item.category_name}</small>
              <strong>{item.name}</strong>
            </span>

            <em>부정 후기 {item.count || 0}건</em>
          </button>
        )
      })}
    </div>
  </div>
) : (
          <div className="wr-issue-empty">
            <strong>바로 연결할 이슈가 없어요.</strong>
            <p>프로젝트를 만든 뒤 작업실에서 분석에 담은 과제를 연결할 수 있습니다.</p>
          </div>
        )}

        <div className="wr-actions">
          <button type="button" className="btn" onClick={() => moveWizardStep(1)}>← 이전 단계</button>
          <button type="button" className="btn primary" onClick={() => moveWizardStep(3)}>선택한 과제 연결하고 다음 →</button>
        </div>
      </div>}

      {wizardStep === 3 && <div className="wr-wizard-pane">
        <div className="wr-wizard-pane-heading">
          <div>
            <h3>설정과 작성 조건을 확인해 주세요</h3>
            <p>프로젝트를 만든 뒤 자료를 등록하고, 이번 초안에 넣을 과제를 다시 고를 수 있어요.</p>
          </div>
          <span className="wr-step-status">마지막 단계</span>
        </div>
        <div className="wr-summary-grid">
          <section className="wr-summary-card">
            <span className="wr-summary-label">우리 행사</span>
            <strong>{displayCondition(settings.eventName, title.trim() || '미입력')}</strong>
            <dl>
              <div><dt>행사 대상</dt><dd>{displayCondition(settings.targetAudience)}</dd></div>
              <div><dt>행사 장소</dt><dd>{displayCondition(settings.venue)}</dd></div>
              <div><dt>작성 목적</dt><dd>{displayCondition(settings.purpose)}</dd></div>
              <div><dt>중요 목표</dt><dd>{displayCondition(settings.keyGoals)}</dd></div>
              <div><dt>운영 제약</dt><dd>{displayCondition(settings.constraints)}</dd></div>
            </dl>
          </section>
          <section className="wr-summary-card wr-summary-reference">
            <span className="wr-summary-label">참고 근거</span>
            <strong>{selectedFestivalObj?.name || '미선택'}</strong>
            <p>프로젝트 연결 과제 <b>{selectedIssues.length}개</b></p>
            {selectedIssues.length ? <ul className="wr-selected-issues">
              {issueOptions.filter(item => selectedIssues.includes(item.id)).map(item => <li key={item.id}>{item.category_name} · {item.name}</li>)}
            </ul> : <p className="wr-no-issues">선택하지 않아도 프로젝트 생성 후 과제를 연결할 수 있어요.</p>}
          </section>
        </div>
        <section className="wr-draft-conditions" aria-labelledby="draft-condition-title">
          <div className="wr-draft-condition-head">
            <div>
              <span className="wr-eyebrow">초안 작성 조건</span>
              <h3 id="draft-condition-title">어떤 초안이 필요한지 알려 주세요</h3>
            </div>
            <small>선택하지 않으면 해당 조건은 비워 둔 채로 저장됩니다.</small>
          </div>
          <div className="wr-condition-grid wr-condition-grid-compact">
            {DRAFT_CONDITIONS.map(condition => <ChoiceChipGroup
              key={condition.key}
              id={`draft-${condition.key}`}
              {...condition}
              value={settings[condition.key]}
              onChange={value => updateWizardSettings(condition.key, value)}
            />)}
          </div>
          <label className="wr-document-note">
            자료 준비 메모 <span>(선택)</span>
            <input maxLength={200} value={settings.documentNote} onChange={event => updateWizardSettings('documentNote', event.target.value)} placeholder="예: 기존 운영계획서 PDF를 등록할 예정이에요" />
          </label>
        </section>
        <p className="wr-create-note">프로젝트를 만들면 우리 행사 조건과 선택한 참고 이슈가 저장됩니다. 이번 초안에 포함할 과제는 작업실에서 별도로 고릅니다.</p>
        <div className="wr-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => moveWizardStep(2)}>← 이전 단계</button>
          <button type="submit" className="btn primary" disabled={busy || !projects || !title.trim() || !festival_id}>
            {busy ? '만드는 중…' : '프로젝트 생성하고 작업실 열기'}
          </button>
        </div>
      </div>}
  </form>
</div>
</div>}

    {!projects ? <WorkspaceLoading label="프로젝트 목록을 불러오고 있어요." /> : project_id ? project ? <>
      <div className="wr-projectbar">
        <button className="text-button" onClick={() => navigate('/?screen=SCR_04')}>← 프로젝트 목록</button>
        <label><span className="sr-only">프로젝트 전환</span><select value={project_id} onChange={event => openProject(event.target.value)}>{projects.map(item => <option key={item.project_id} value={item.project_id}>{item.title}</option>)}</select></label>
      </div>
      <Workroom key={`${user.user_id}:${project_id}`} project={project} user={user} />
    </> : <ErrorState compact kind="project" onBack={() => navigate('/?screen=SCR_04')} backLabel="프로젝트 목록으로" /> : <>
      <div className="wr-list-heading"><h2>기존 프로젝트 이어서 작업 <span>{projects.length}</span></h2></div>
      {canUseProTools && <section className="wr-pro-tools" aria-label="프로젝트 관리">
        <div><strong>프로젝트 관리</strong><small>프로젝트 이름이나 참고 축제를 찾고, 진행 상태별로 정리할 수 있어요.</small></div>
        <label><span className="sr-only">프로젝트 검색</span><input value={projectQuery} onChange={event => setProjectQuery(event.target.value)} placeholder="프로젝트 또는 참고 축제 검색" /></label>
        <label><span className="sr-only">진행 상태</span><select value={projectStage} onChange={event => setProjectStage(event.target.value)}><option value="all">전체 상태</option><option value="등록">등록</option><option value="대조">대조</option><option value="초안">초안</option></select></label>
        <label><span className="sr-only">정렬</span><select value={projectSort} onChange={event => setProjectSort(event.target.value)}><option value="recent">최근 수정순</option><option value="name">프로젝트명순</option></select></label>
      </section>}
      {projects.length ? visibleProjects.length ? <div className="wr-project-scroll" tabIndex="0" aria-label="기존 프로젝트 목록. 가로로 스크롤할 수 있습니다."><div className="wr-project-grid">{visibleProjects.map(item => {
        const saved = readSavedWork(user.user_id, item.project_id, item.event_conditions)
        const ourEventName = saved.settings?.eventName || item.title
        const menuOpen = openProjectMenuId === item.project_id
        return <article className="panel wr-project-card" key={item.project_id}>
          <div className="wr-card-top">
            <span className="badge">{item.stage}</span>
            <div className="wr-card-top-right">
              <span className="wr-ref-pill">참고 데이터 · {item.festival_name}</span>
              <div className="wr-card-menu">
                <button
                  type="button"
                  className="wr-card-more"
                  aria-label={`${item.title} 프로젝트 더보기`}
                  aria-expanded={menuOpen}
                  onClick={() => setOpenProjectMenuId(current => current === item.project_id ? '' : item.project_id)}
                >
                  <span aria-hidden="true">⋮</span>
                </button>
                {menuOpen && <div className="wr-card-menu-popover">
                  <button type="button" onClick={() => deleteProject(item)} disabled={deletingProjectId === item.project_id}>
                    {deletingProjectId === item.project_id ? '삭제 중…' : '프로젝트 삭제'}
                  </button>
                </div>}
              </div>
            </div>
          </div>
          <button type="button" className="wr-project-open" onClick={() => openProject(item.project_id)}>
            <h2>{ourEventName}</h2>
            <p className="wr-card-sub">{item.title !== ourEventName ? item.title : '우리 행사 운영 보완 프로젝트'}</p>
            <div className="wr-card-meta"><span>문서 {item.doc_count}건</span><span>연결 과제 {(saved.linked || []).length}개</span><span>개선 초안 {item.action_count || 0}건</span></div>
            <small>{item.updated_at} 수정</small>
            <span className="wr-card-arrow">이어서 작업하기 →</span>
          </button>
        </article>
      })}</div></div> : <section className="panel empty-state"><p>조건에 맞는 프로젝트가 없습니다.</p></section> : (
        <section className="panel wr-empty-onboarding">
          <h2>아직 시작한 프로젝트가 없어요</h2>
          <p>
  우리 행사 정보를 먼저 설정하고, 참고할 축제 후기 이슈를 골라 첫 번째 운영 보완 초안을
  <br />
  만들어 보세요.
</p>
          <div className="wr-actions">
            <button className="btn primary" onClick={() => openWizard()}>＋ 첫 프로젝트 시작하기</button>
            <AppLink className="btn" href="/?screen=SCR_02">축제 분석 먼저 둘러보기</AppLink>
          </div>
        </section>
      )}
    </>}

    {!project_id && <section className="panel wr-saved-basket" aria-label="분석에서 담은 과제">
      <div className="wr-section-top">
        <div>
          <h2>분석에서 담은 과제 <span className="wr-count">{totalSavedCount}개</span></h2>
          <p>축제 분석에서 보관한 전체 과제예요. 프로젝트에 추가해도 이곳에 남아, 다른 프로젝트에서도 다시 활용할 수 있어요.</p>
        </div>
        <AppLink className="btn" href="/?screen=SCR_02">축제 분석에서 과제 담기 →</AppLink>
      </div>

      {(basketDeleteError || accountTasks.error) && <p className="wr-error" role="alert">{basketDeleteError || accountTasks.error}<button type="button" className="text-button" onClick={() => { setBasketDeleteError(''); accountTasks.reload() }}>목록 다시 불러오기</button></p>}
      {accountTasks.loading && <p role="status">담은 과제를 계정과 동기화하는 중입니다.</p>}
      {savedFestivals.length ? savedFestivals.map(festival => {
        const matchingProjects = projects?.filter(item => item.festival_id === festival.festival_id) || []
        const pickerOpen = openBasketFestivalId === festival.festival_id
        return <div className="wr-basket-entry" key={festival.festival_id}>
          <div className="wr-basket-row">
            <div>
              <h3><span className="badge">참고 축제</span> {festival.name} <span className="badge">{baskets[festival.festival_id].length}개</span></h3>
              <ul>{baskets[festival.festival_id].map(issue => <li key={issue}><span>{issue.replace('|', ' · ')}</span><button type="button" className="wr-basket-remove" aria-label={`${festival.name} ${issue.replace('|', ' ')} 담은 과제 삭제`} title="담은 과제 삭제" disabled={!!deletingBasketKey || accountTasks.loading || busy} onClick={() => deleteBasketTask(festival.festival_id, issue)}>{deletingBasketKey === JSON.stringify([festival.festival_id, issue]) ? '…' : '×'}</button></li>)}</ul>
            </div>
            <div className="wr-basket-actions">
              <button className="btn" onClick={() => setOpenBasketFestivalId(pickerOpen ? '' : festival.festival_id)}>프로젝트에 추가</button>
              <button className="btn primary" onClick={() => openWizard(festival.festival_id)}>이 과제로 새 프로젝트</button>
            </div>
          </div>
          {pickerOpen && <div className="wr-basket-picker" aria-label={`${festival.name} 프로젝트에 과제 추가`}>
            {matchingProjects.length ? <><div><strong>과제를 추가할 프로젝트를 선택하세요</strong><small>{festival.name}을 참고 데이터로 사용하는 프로젝트예요.</small></div><div className="wr-basket-picker-list">{matchingProjects.map(item => <button className="btn" key={item.project_id} onClick={() => openProject(item.project_id, true)}>{item.title}에 추가 →</button>)}</div></> : <div><strong>연결할 프로젝트가 아직 없어요</strong><small>이 축제를 참고 데이터로 하는 새 프로젝트를 먼저 만들어 주세요.</small></div>}
            <button type="button" className="text-button" onClick={() => setOpenBasketFestivalId('')}>닫기</button>
          </div>}
        </div>
      }) : !accountTasks.loading && !accountTasks.error ? (
        <div className="wr-basket-empty">
          <p>아직 축제 분석에서 담아둔 과제가 없습니다. 축제 분석에서 참고할 문제를 담아두거나, 바로 새 프로젝트를 시작해 보세요.</p>
        </div>
      ) : null}
    </section>}
  </div>
}

export function Workroom({ project, user }) {
  const accountTasks = useAccountTasks()
  const basketText = useAnalysisBasketSnapshot()
  const location = useLocation()
  const navigate = useNavigate()
  const [connecting, setConnecting] = useState(() => new URLSearchParams(location.search).get('connect') === '1')
  const [linkChoice, setLinkChoice] = useState([])
  const key = getWorkroomKey(user.user_id, project.project_id)
  const [work, setWork] = useState(() => readSavedWork(user.user_id, project.project_id, project.event_conditions))
  const [editingSettings, setEditingSettings] = useState(false)
  const [settingsDraft, setSettingsDraft] = useState(() => work.settings || DEFAULT_SETTINGS)
  const comparisonSnapshotKey = `compare:${user.user_id}:${user.plan_type}:${project.project_id}`
  const docsSnapshotKey = `docs:${user.user_id}:${project.project_id}`
  const [data, setData] = useState(() => readWorkspaceSnapshot(comparisonSnapshotKey))
  const [comparisonLoading, setComparisonLoading] = useState(false)
  const [comparisonError, setComparisonError] = useState('')
  const [projectDocs, setProjectDocs] = useState(() => readWorkspaceSnapshot(docsSnapshotKey) || [])
  const [projectDocsLoading, setProjectDocsLoading] = useState(true)
  const [projectDocsError, setProjectDocsError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const [step, setStepState] = useState(() => work.activeStep || 'compare')
  const setStep = next => {
    if (!['upload', 'compare', 'draft'].includes(next)) return
    setStepState(next)
    setWork(previous => ({ ...previous, activeStep: next }))
  }
  const [documentPanelOpen, setDocumentPanelOpen] = useState(() => new URLSearchParams(location.search).get('document') === '1')
  const [active, setActive] = useState('')
  const [taskView, setTaskView] = useState('priority')
  const [openTaskMenuId, setOpenTaskMenuId] = useState('')
  const [deletingTaskId, setDeletingTaskId] = useState('')
  const [docTitle, setDocTitle] = useState('')
  const [docText, setDocText] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [requestingReview, setRequestingReview] = useState(false)
  const [evidence, setEvidence] = useState(null)
  const [reviewCode, setReviewCode] = useState('')
  const [reviewCodeError, setReviewCodeError] = useState('')
  const linkedReviewIds = [...new Set((work.draft || '').match(/\bREV_[A-Za-z0-9_]+\b/g) || [])]
  const openDraftReview = value => {
    const id = value.trim().toUpperCase()
    if (!/^REV_[A-Z0-9_]{1,96}$/.test(id)) {
      setReviewCodeError('REV_SJ_0040처럼 후기 코드를 입력해 주세요.')
      return
    }
    setReviewCodeError('')
    setEvidence({ reviewIds: [id], title: `연결 후기 · ${id}` })
  }
  const draftSync = useProjectDraft(project.project_id, work.draft, value => setWork(previous => ({ ...previous, draft: value })))
  const locked = useRef(false)
  const fileInput = useRef(null)
  const comparisonRef = useRef(null)

  useEffect(() => {
    const search = new URLSearchParams(location.search)
    if (search.get('document') !== '1') return
    setDocumentPanelOpen(true)
    search.delete('document')
    navigate(`/?${search.toString()}`, { replace: true })
  }, [location.search, navigate])

  useEffect(() => {
    const controller = new AbortController()
    setComparisonLoading(true)
    setComparisonError('')
    loadWorkspaceComparison({ project_id: project.project_id, festival_id: project.festival_id }, controller.signal)
      .then(result => {
        setError('')
        setData(result)
        writeWorkspaceSnapshot(comparisonSnapshotKey, result)
        setActive(previous => previous || comparisonTasks(result)[0]?.id || '')
      })
      .catch(err => { if (!controller.signal.aborted) setComparisonError(err.message) })
      .finally(() => { if (!controller.signal.aborted) setComparisonLoading(false) })
    return () => controller.abort()
  }, [project.project_id, project.festival_id, revision, comparisonSnapshotKey])

  useEffect(() => {
    const controller = new AbortController()
    setProjectDocsLoading(true)
    setProjectDocsError('')
    workspaceApi(`/projects/${encodeURIComponent(project.project_id)}/docs`, { signal: controller.signal })
      .then(result => { setProjectDocs(result.data || []); writeWorkspaceSnapshot(docsSnapshotKey, result.data || []) })
      .catch(err => { if (!controller.signal.aborted) setProjectDocsError(err.message) })
      .finally(() => { if (!controller.signal.aborted) setProjectDocsLoading(false) })
    return () => controller.abort()
  }, [project.project_id, revision, docsSnapshotKey])

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(work))
    } catch {
      setNotice('브라우저 저장 공간이 부족해 편집 내용은 현재 화면에서만 유지됩니다.')
    }
  }, [key, work])

  const saveSettings = () => {
    const nextSettings = cleanConditionSettings(settingsDraft)
    setWork(previous => ({ ...previous, settings: nextSettings }))
    setSettingsDraft(nextSettings)
    setEditingSettings(false)
    setNotice('우리 행사 설정을 저장했습니다.')
  }

  const allTasks = data ? comparisonTasks(data) : []
  const tasks = allTasks.filter(task => work.linked.includes(task.id))
  const savedKeys = parseAnalysisBaskets(basketText)[project.festival_id] || []
  const candidateIds = new Set([
    ...allTasks
      .filter(task => savedKeys.includes(`${task.category_name}|${task.name}`))
      .map(task => task.id),
    ...(work.importedAnalysis || []),
  ])
  const candidates = allTasks.filter(task => candidateIds.has(task.id))
  const availableCandidates = candidates.filter(taskItem => !work.linked.includes(taskItem.id))
  const hasAvailableCandidates = availableCandidates.length > 0
  const selected = tasks.filter(task => work.selected.includes(task.id))
  const task = tasks.find(task => task.id === active) || tasks[0]
  const documentGroups = task ? Array.from((task.clauses || []).reduce((groups, doc) => {
    const title = doc.title || '제목 없는 자료'
    const group = groups.get(title) || { title, excerpts: [] }
    if (doc.clause_summary && !group.excerpts.includes(doc.clause_summary)) group.excerpts.push(doc.clause_summary)
    groups.set(title, group)
    return groups
  }, new Map()).values()) : []
  const projectDocumentGroups = Array.from(projectDocs.reduce((groups, doc) => {
    const title = doc.title || '제목 없는 자료'
    const group = groups.get(title) || { title, scope: doc.scope }
    if (doc.scope === 'project') group.scope = 'project'
    groups.set(title, group)
    return groups
  }, new Map()).values())
  const prioritizedTasks = [...tasks].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'))
  const taskGroups = []
  tasks.forEach(taskItem => {
    let group = taskGroups.find(item => item.categoryName === taskItem.category_name)
    if (!group) {
      group = { categoryName: taskItem.category_name, tasks: [] }
      taskGroups.push(group)
    }
    group.tasks.push(taskItem)
  })
  taskGroups.forEach(group => group.tasks.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko')))

  const toggle = id => setWork(previous => ({
    ...previous,
    selected: previous.selected.includes(id)
      ? previous.selected.filter(value => value !== id)
      : [...new Set([...previous.selected, id])],
  }))

  const setTaskSelection = (ids, checked) => setWork(previous => ({
    ...previous,
    selected: checked
      ? [...new Set([...previous.selected, ...ids])]
      : previous.selected.filter(id => !ids.includes(id)),
  }))

  const selectTaskForComparison = id => {
    setActive(id)
    setOpenTaskMenuId('')
    requestAnimationFrame(() => comparisonRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const unlinkTask = id => {
    setWork(previous => ({
      ...disconnectProjectTask(previous, id),
      // 실수로 해제해도 '담은 과제 가져오기'에서 다시 연결할 수 있도록 보관한다.
      importedAnalysis: [...new Set([...(previous.importedAnalysis || []), id])],
    }))
    setOpenTaskMenuId('')
    if (active === id) setActive(tasks.find(taskItem => taskItem.id !== id)?.id || '')
  }

  const deleteSavedTask = async taskItem => {
    if (locked.current || busy || accountTasks.loading) return
    const confirmed = window.confirm(`“${taskItem.category_name} · ${taskItem.name}” 과제를 삭제할까요?\n계정의 담은 과제 목록에서 삭제하고, 이 프로젝트의 연결과 초안 포함 선택을 해제합니다.\n이미 작성한 초안과 다른 프로젝트의 연결은 유지됩니다. 필요하면 축제 분석에서 다시 담을 수 있어요.`)
    if (!confirmed) return
    locked.current = true
    setBusy(true); setDeletingTaskId(taskItem.id); setError(''); setNotice('')
    try {
      await accountTasks.remove({ kind: 'analysis', scope: project.festival_id, key: `${taskItem.category_name}|${taskItem.name}` })
      setWork(previous => removeProjectTask(previous, taskItem.id))
      setLinkChoice(previous => previous.filter(id => id !== taskItem.id))
      setOpenTaskMenuId('')
      if (active === taskItem.id) setActive(tasks.find(item => item.id !== taskItem.id)?.id || '')
      setNotice(`${taskItem.category_name} · ${taskItem.name} 과제를 계정에서 삭제하고 이 프로젝트의 연결을 해제했습니다. 작성한 초안은 유지됩니다.`)
    } catch (err) {
      setError(`과제를 삭제하지 못했습니다. ${err.message || '잠시 후 다시 시도해 주세요.'}`)
    } finally {
      locked.current = false; setBusy(false); setDeletingTaskId('')
    }
  }

  const renderTaskRow = (taskItem, compactCategory = false) => {
    const menuOpen = openTaskMenuId === taskItem.id
    return <tr key={taskItem.id} className={taskItem.id === active ? 'selected' : ''}>
      <td><input type="checkbox" aria-label={`${taskItem.category_name} ${taskItem.name} 초안에 포함`} checked={work.selected.includes(taskItem.id)} onChange={() => toggle(taskItem.id)} /></td>
      <td className={compactCategory ? 'wr-task-category-placeholder' : ''}>{compactCategory ? '↳' : taskItem.category_name}</td>
      <td><button className="text-button wr-task-name" onClick={() => selectTaskForComparison(taskItem.id)}>{taskItem.name}</button></td>
      <td><div className="evidence-label"><strong>{taskItem.count}건</strong><span> / {taskItem.total}건 · {taskItem.percent}%</span></div><div className="mini-bar"><i style={{ width: `${taskItem.percent}%` }} /></div></td>
      <td className="wr-task-menu-cell"><div className="wr-task-menu"><button type="button" className="wr-task-more" aria-label={`${taskItem.name} 과제 더보기`} aria-expanded={menuOpen} onClick={() => setOpenTaskMenuId(current => current === taskItem.id ? '' : taskItem.id)}>⋮</button>{menuOpen && <div className="wr-task-menu-popover"><button type="button" disabled={busy} onClick={() => unlinkTask(taskItem.id)}>이 프로젝트 연결 해제</button><button type="button" className="wr-task-delete" disabled={busy || accountTasks.loading} onClick={() => deleteSavedTask(taskItem)}>{deletingTaskId === taskItem.id ? '삭제 중…' : '담은 과제 삭제'}</button></div>}</div></td>
    </tr>
  }

  const importTasks = () => {
    if (!hasAvailableCandidates) return
    setLinkChoice([])
    setConnecting(true)
  }
  const confirmLinks = () => {
    const ids = linkChoice.filter(id => availableCandidates.some(task => task.id === id))
    setWork(previous => connectProjectTasks(previous, ids))
    setNotice(`${ids.length}개 과제를 이 프로젝트에 연결했습니다. 이번 초안에 포함할 과제를 체크해 주세요.`)
    setConnecting(false)
    setLinkChoice([])
  }

  const upload = async event => {
    event.preventDefault()
    if (locked.current || (!file && !docText.trim())) return
    if (file && (!/\.(pdf|hwpx|txt)$/i.test(file.name) || file.size > 10 * 1024 * 1024)) {
      setError('PDF·HWPX·TXT 파일을 10MB 이하로 선택해 주세요.')
      return
    }
    locked.current = true; setBusy(true); setError(''); setNotice('')
    try {
      let options
      if (file) {
        const form = new FormData()
        form.append('file', file)
        form.append('title', docTitle.trim() || file.name)
        options = { form }
      } else {
        options = { body: { title: docTitle.trim() || '직접 입력한 운영 자료', text: docText.trim() } }
      }
      const result = await workspaceApi(`/projects/${encodeURIComponent(project.project_id)}/docs`, {
        method: 'POST',
        ...options,
        timeout: 60000,
      })
      const matchedTask = tasks.find(taskItem => result.docs?.some(doc => doc.category_id === taskItem.category_id))
      if (matchedTask) setActive(matchedTask.id)
      setNotice(matchedTask
        ? `자료를 등록했습니다. ${matchedTask.category_name} 과제를 선택해 대조 내용을 보여드려요.`
        : `자료를 등록했습니다. ${result.saved_count}개 조항을 대조에 반영합니다.`)
      setRevision(value => value + 1)
      setStep('compare')
      setDocumentPanelOpen(false)
      setDocTitle('')
      setFile(null)
      setDocText('')
      if (fileInput.current) fileInput.current.value = ''
    } catch (err) {
      setError(err.message)
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  const generate = async () => {
    if (locked.current || !selected.length) return
    if (work.draft && !window.confirm('새 초안으로 현재 편집 내용을 교체할까요? 필요한 내용은 먼저 복사하거나 저장해 주세요.')) return
    let requests
    try { requests = selectedEvidenceRequests(selected) } catch (err) { setError(err.message); return }
    locked.current = true; setBusy(true); setError(''); setNotice('')
    const sections = []; const failures = []; let fallbackCount = 0
    const currentSettings = work.settings || DEFAULT_SETTINGS

    for (const selection of requests) {
      const { category_id, tag_ids, review_ids, scopeKey } = selection
      try {
        const result = await workspaceApi(`/projects/${encodeURIComponent(project.project_id)}/actions/generate`, {
          method: 'POST',
          body: {
            category_id,
            tag_ids,
            review_ids,
            draft_purpose: currentSettings.purpose,
            event_conditions: currentSettings,
            ...(work.actionIds[scopeKey] ? { action_id: work.actionIds[scopeKey] } : {}),
          },
          timeout: 120000,
        })
        setWork(previous => ({ ...previous, actionIds: { ...previous.actionIds, [scopeKey]: result.action_id } }))
        if (!result.inputs?.selected_review_ids || result.inputs.selected_review_ids.length !== review_ids.length || !result.inputs.selected_review_ids.every(id => review_ids.includes(id))) {
          throw new Error('선택 근거 기능이 반영된 백엔드 서버를 다시 실행해 주세요.')
        }
        const reflected = result.inputs?.event_conditions
        const expected = Object.entries(currentSettings).filter(([,value]) => typeof value === 'string' && value.trim())
        if (!reflected || expected.some(([key,value]) => reflected[key] !== value.trim())) {
          throw new Error('행사 조건을 초안 생성에 반영하지 못했습니다. 최신 백엔드 서버로 실행 중인지 확인해 주세요.')
        }
        const isFallback = result.generator === 'fallback_template'
        if (isFallback) fallbackCount += 1
        const draft = result.result
        sections.push(
          `${result.category_name} — ${draft.action_title}\n` +
          `선택한 과제: ${selected.filter(item => item.category_id === category_id).map(item => item.name).join(', ')}\n` +
          `활용한 후기: ${result.result.evidence_review_ids.join(', ')}\n\n` +
          `■ 작성 방식\n${isFallback ? `기본 템플릿 초안 · AI 생성 결과가 아닙니다.\n${result.fallback_reason || 'AI 연결 상태를 확인해 주세요.'}` : `AI 생성 초안 (${result.generator}) · 내용 검토가 필요합니다.`}\n\n` +
          `■ 후기 근거\n${draft.issue_evidence}\n\n` +
          `■ 보완 초안\n${draft.ai_draft}\n\n` +
          `■ 개선 후보\n${(draft.improvement_candidates || []).map(item => `- ${item}`).join('\n')}\n\n` +
          `■ 추가 확인 자료\n${(draft.extra_check_needed || []).map(item => `- ${item}`).join('\n')}`
        )
      } catch (err) {
        failures.push(err.message)
      }
    }

    if (sections.length) {
      const headerMeta =
        `우리 행사: ${currentSettings.eventName || project.title} (대상: ${displayCondition(currentSettings.targetAudience)} · 장소: ${displayCondition(currentSettings.venue)})\n` +
        `작성 목적: ${displayCondition(currentSettings.purpose)} | 목표: ${displayCondition(currentSettings.keyGoals)} | 제약: ${displayCondition(currentSettings.constraints)}\n` +
        `초안 조건: ${displayCondition(currentSettings.draftScope)} | ${displayCondition(currentSettings.proposalLevel)} | ${displayCondition(currentSettings.evidenceStyle)} | 자료 상태: ${displayCondition(currentSettings.documentStatus)}\n` +
        `참고 축제 후기 데이터: ${project.festival_name}`
      setWork(previous => ({
        ...previous,
        draft: `${headerMeta}\n\n${project.title} 개선 기획안 초안\n\n${sections.join('\n\n────────────────\n\n')}`,
      }))
      setStep('draft')
      setNotice(fallbackCount ? `행사 조건을 반영한 초안을 만들었습니다. ${fallbackCount}개 항목은 AI 대신 기본 템플릿으로 작성됐으니 내용을 확인해 주세요.` : '우리 행사 조건과 선택한 근거를 반영한 AI 초안을 생성했습니다.')
    }
    if (failures.length) setError(`일부 항목을 생성하지 못했습니다: ${failures.join(' / ')}`)
    locked.current = false; setBusy(false)
  }

  const requestReview = async () => {
    const actionIds = [...new Set(Object.values(work.actionIds || {}).filter(Boolean))]
    if (!actionIds.length) {
      setError('검토를 요청할 초안을 먼저 생성해 주세요.')
      return
    }
    setRequestingReview(true)
    setError('')
    try {
      const result = await collaborationApi.listProjectActions(project.project_id)
      const actions = result.data || []
      const requestable = actionIds.filter(actionId => {
        const action = actions.find(item => item.action_id === actionId)
        return action && !['검토 요청', '승인'].includes(action.review_status)
      })
      if (!requestable.length) {
        setNotice('현재 초안은 이미 검토 중이거나 승인 완료 상태예요.')
        return
      }
      await Promise.all(requestable.map(actionId => collaborationApi.updateReviewStatus(project.project_id, actionId, '검토 요청')))
      setNotice(`${requestable.length}개 초안을 검토 요청으로 보냈어요. 팀 작업공간에서 의견과 승인 상태를 확인할 수 있어요.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setRequestingReview(false)
    }
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(work.draft); setNotice('초안을 복사했습니다.') }
    catch { setError('복사하지 못했습니다. 초안 내용을 선택해 복사해 주세요.') }
  }

  const download = () => {
    const blob = new Blob(['\ufeff', work.draft], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${project.title.replace(/[\\/:*?"<>|]/g, '_')}_초안.txt`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const print = () => {
    const popup = window.open('', '_blank', 'width=840,height=900')
    if (!popup) { setError('PDF 저장을 위해 팝업을 허용해 주세요.'); return }
    popup.document.title = `${project.title} 초안`
    const style = popup.document.createElement('style')
    style.textContent = '@page{size:A4;margin:20mm}body{font:14px/1.8 sans-serif;color:#25282f}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}'
    const pre = popup.document.createElement('pre')
    pre.textContent = work.draft
    popup.document.head.append(style)
    popup.document.body.append(pre)
    popup.print()
  }

  const steps = [['compare', '기획서·후기 대조'], ['draft', '개선 기획안 초안']]
  const s = work.settings || DEFAULT_SETTINGS

  return <>
    <div className="page-meta">
      <strong>우리 행사: {s.eventName || project.title}</strong>
      <span className="badge">참고 데이터 · {project.festival_name}</span>
      <button type="button" className="text-button" onClick={() => { setSettingsDraft(s); setEditingSettings(v => !v) }}>
        {editingSettings ? '설정 닫기' : '행사 조건 수정'}
      </button>
    </div>

    <section className="panel wr-project-documents" aria-labelledby="project-documents-title">
      <div className="wr-project-documents-head">
        <div><h2 id="project-documents-title">프로젝트 자료</h2><p>등록한 운영 자료는 아래 과제와 방문객 후기 대조에 활용돼요.</p></div>
        <button type="button" className="btn primary" disabled={busy} onClick={() => setDocumentPanelOpen(true)}>자료 등록</button>
      </div>
      {projectDocsLoading && !projectDocs.length ? <p className="wr-project-documents-state">자료를 확인하는 중이에요.</p> : projectDocsError ? <p className="wr-project-documents-state" role="alert">{projectDocsError}</p> : projectDocumentGroups.length ? <details className="wr-project-document-list"><summary>활용 가능한 자료 {projectDocumentGroups.length}건 보기</summary><ul>{projectDocumentGroups.map(doc => <li key={doc.title}><span title={doc.title}>{doc.title}</span><em>{doc.scope === 'project' ? '이 프로젝트에 등록됨' : '참고 축제 공용 자료'}</em></li>)}</ul></details> : <p className="wr-project-documents-state">아직 등록한 자료가 없어요. 운영계획서나 제안요청서를 등록해 후기 근거와 대조해 보세요.</p>}
    </section>

    {editingSettings && <section className="panel wr-settings-panel" aria-label="우리 행사 조건 설정">
      <div className="wr-settings-head">
        <div><h2>우리 행사와 초안 조건</h2><p>수정한 조건은 다음 초안 작성에도 그대로 반영됩니다.</p></div>
        <span className="wr-scope-label">우리 행사</span>
      </div>
      <div className="wr-form-grid">
        <label>우리 행사명<input value={settingsDraft.eventName} onChange={event => setSettingsDraft(draft => ({ ...draft, eventName: event.target.value }))} placeholder="예: 2027 광주 봄꽃축제" /></label>
        <label>행사 장소<input value={settingsDraft.venue} onChange={event => setSettingsDraft(draft => ({ ...draft, venue: event.target.value }))} placeholder="예: 강변 공원 일대" /></label>
      </div>
      <div className="wr-condition-grid">
        {PROJECT_CONDITIONS.map(condition => <ChoiceChipGroup
          key={condition.key}
          id={`edit-${condition.key}`}
          {...condition}
          value={settingsDraft[condition.key]}
          onChange={value => setSettingsDraft(draft => ({ ...draft, [condition.key]: value }))}
        />)}
      </div>
      <section className="wr-draft-conditions" aria-labelledby="edit-draft-condition-title">
        <div className="wr-draft-condition-head"><div><span className="wr-eyebrow">초안 작성 조건</span><h3 id="edit-draft-condition-title">생성 결과에 반영할 범위를 조정하세요</h3></div></div>
        <div className="wr-condition-grid wr-condition-grid-compact">
          {DRAFT_CONDITIONS.map(condition => <ChoiceChipGroup
            key={condition.key}
            id={`edit-draft-${condition.key}`}
            {...condition}
            value={settingsDraft[condition.key]}
            onChange={value => setSettingsDraft(draft => ({ ...draft, [condition.key]: value }))}
          />)}
        </div>
        <label className="wr-document-note">자료 준비 메모 <span>(선택)</span><input maxLength={200} value={settingsDraft.documentNote} onChange={event => setSettingsDraft(draft => ({ ...draft, documentNote: event.target.value }))} placeholder="예: 기존 운영계획서 PDF를 등록할 예정이에요" /></label>
      </section>
      <div className="wr-actions">
        <button type="button" className="btn" onClick={() => setEditingSettings(false)}>취소</button>
        <button type="button" className="btn primary" onClick={saveSettings}>설정 저장</button>
      </div>
    </section>}

    <div className="steps" aria-label="기획 작업 단계">
      {steps.map(([id, label], index) => (
        <button key={id} className={`step${step === id ? ' active' : ''}`} aria-current={step === id ? 'step' : undefined} disabled={busy} onClick={() => setStep(id)}>
          <span className="step-number">{index + 1}</span>{label}
        </button>
      ))}
    </div>

    {error && <p className="wr-error" role="alert">{error} <button className="text-button" onClick={() => setRevision(value => value + 1)}>대조 결과 새로고침</button></p>}
    {notice && <p className="wr-notice" role="status">{notice}</p>}

    {connecting && <section className="panel wr-connect-panel" aria-label="분석 과제를 프로젝트에 추가">
      <div className="panel-heading"><div><h2>분석 과제 추가</h2><p className="heading-hint">아래에서 추가할 과제를 체크한 뒤, 오른쪽 아래의 ‘과제 추가하기’ 버튼을 눌러 주세요.</p></div></div>
      {!data ? <p role="status">과제를 불러오는 중입니다.</p> : availableCandidates.length ? <div className="wr-connect-options">{availableCandidates.map(taskItem => <label key={taskItem.id}>
        <input type="checkbox" disabled={busy} checked={linkChoice.includes(taskItem.id)} onChange={event => setLinkChoice(previous => event.target.checked ? [...previous, taskItem.id] : previous.filter(id => id !== taskItem.id))} />
        <span><strong>{taskItem.category_name} · {taskItem.name}</strong><small>연결된 부정 후기 {taskItem.count}건</small></span><em>{linkChoice.includes(taskItem.id) ? '선택됨' : '선택'}</em>
      </label>)}</div> : <div className="empty-state"><p>새로 추가할 분석 과제가 없습니다.</p><AppLink className="btn" href={`/?screen=SCR_02&festival_id=${project.festival_id}`}>축제 분석 보기</AppLink></div>}
      <div className="wr-actions"><button className="btn" disabled={busy} onClick={() => setConnecting(false)}>닫기</button><button className="btn primary" disabled={busy || !linkChoice.length} onClick={confirmLinks}>{linkChoice.length ? `${linkChoice.length}개 과제 추가하기` : '과제를 선택해 주세요'}</button></div>
    </section>}

    {documentPanelOpen && <div className="wr-document-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setDocumentPanelOpen(false) }}>
      <form className="panel wr-upload wr-document-dialog" onSubmit={upload} role="dialog" aria-modal="true" aria-labelledby="document-register-title">
      <div className="wr-document-dialog-heading"><div><h2 id="document-register-title">운영 자료 등록</h2><p>제안요청서·과업지시서·운영계획서 등을 등록해 방문 후기와 대조하세요.</p></div><button type="button" className="wr-document-close" aria-label="자료 등록 창 닫기" disabled={busy} onClick={() => setDocumentPanelOpen(false)}>×</button></div>
      {error && <p className="wr-error wr-document-error" role="alert">{error}</p>}
      <label>자료 제목<input value={docTitle} maxLength={200} onChange={event => setDocTitle(event.target.value)} placeholder="등록할 자료의 제목" disabled={busy} /></label>
      <label
  className="wr-drop"
  onDragOver={event => event.preventDefault()}
  onDrop={event => {
    event.preventDefault()
    if (!busy) {
      setFile(event.dataTransfer.files[0] || null)
      setDocText('')
      setError('')
    }
  }}
>
  <span className="wr-drop-title">파일 선택 또는 이곳에 끌어 놓기</span>
  <input
    ref={fileInput}
    type="file"
    accept=".pdf,.hwpx,.txt"
    disabled={busy}
    className="wr-drop-input-hidden"
    onChange={event => {
      setFile(event.target.files[0] || null)
      setDocText('')
      setError('')
    }}
  />
  <span className="wr-drop-picker">
    <span className="wr-drop-btn">파일 선택</span>
    
    <span className="wr-drop-filename">{file ? file.name : '선택된 파일 없음'}</span>
  </span>
  <small className="wr-drop-hint">PDF · HWPX · TXT / 최대 10MB</small>
</label>
      <label>또는 운영 내용 직접 입력<textarea rows={7} value={docText} disabled={busy} onChange={event => { setDocText(event.target.value); setFile(null); setError(''); if (fileInput.current) fileInput.current.value = '' }} placeholder="주차·대기 줄·먹거리·부스 운영 계획을 입력해 주세요." /></label>
      <small>등록 자료는 현재 프로젝트에만 저장되며, 이 프로젝트의 후기 대조와 초안 작성에 활용됩니다.</small><div className="wr-actions"><button type="button" className="btn" disabled={busy} onClick={() => setDocumentPanelOpen(false)}>취소</button><button className="btn primary" disabled={busy || (!file && !docText.trim())}>{busy ? '자료를 등록하는 중…' : '자료 등록하고 대조하기'}</button></div>
    </form></div>}

    {step === 'compare' && <div className="wr-content-stable">{!data ? comparisonError ? <ErrorState compact error={comparisonError} onRetry={() => setRevision(value => value + 1)} /> : <WorkspaceLoading label="문서와 후기 근거를 불러오고 있어요." /> : <DataRefreshFrame pending={comparisonLoading} error={comparisonError} onRetry={() => setRevision(value => value + 1)}>
      <section className="panel"><div className="panel-heading wr-task-panel-heading"><div><h2>프로젝트에 연결한 과제 <span className="count-text">{tasks.length}</span></h2><p className="heading-hint">과제명을 누르면 후기와 자료를 대조하고, ⋮ 메뉴에서 연결 해제하거나 담은 과제를 삭제할 수 있어요.</p></div><div className="wr-task-toolbar">{!connecting && hasAvailableCandidates && <button className="btn" onClick={importTasks}>분석 과제 추가</button>}<div className="wr-view-switch" role="group" aria-label="과제 보기 방식"><button type="button" className={taskView === 'priority' ? 'active' : ''} aria-pressed={taskView === 'priority'} onClick={() => setTaskView('priority')}>우선순위</button><button type="button" className={taskView === 'category' ? 'active' : ''} aria-pressed={taskView === 'category'} onClick={() => setTaskView('category')}>운영 항목별</button></div></div></div>
        {tasks.length > 0 && <div className="table-scroll"><table className={`task-table${taskView === 'category' ? ' grouped' : ''}`}><thead><tr><th><input type="checkbox" aria-label="현재 목록의 과제를 모두 초안에 포함" checked={tasks.every(taskItem => work.selected.includes(taskItem.id))} onChange={event => setTaskSelection(tasks.map(taskItem => taskItem.id), event.target.checked)} /></th>{taskView === 'priority' ? <><th>운영 항목</th><th>개선 과제명</th></> : <th colSpan="2">세부 과제</th>}<th>연결된 부정 후기 · 항목 내 비중</th><th><span className="sr-only">과제 더보기</span></th></tr></thead>{taskView === 'priority' ? <tbody>{prioritizedTasks.map(taskItem => renderTaskRow(taskItem))}</tbody> : taskGroups.map(group => { const groupIds = group.tasks.map(taskItem => taskItem.id); const groupSelected = groupIds.every(id => work.selected.includes(id)); return <tbody key={group.categoryName}><tr className="wr-task-group-row"><td><input type="checkbox" aria-label={`${group.categoryName} 과제 모두 초안에 포함`} checked={groupSelected} onChange={event => setTaskSelection(groupIds, event.target.checked)} /></td><td colSpan="4"><div className="wr-task-group-title"><strong>{group.categoryName}</strong><span>{group.tasks.length}개 과제</span></div></td></tr>{group.tasks.map(taskItem => renderTaskRow(taskItem, true))}</tbody>})}</table></div>}
        {!tasks.length && <div className="empty-state"><p>아직 연결한 과제가 없습니다. 축제 분석에서 과제를 담아 이 프로젝트에 추가해 보세요.</p>{hasAvailableCandidates && <button className="btn primary" onClick={importTasks}>분석 과제 추가</button>}<AppLink className="btn" href={`/?screen=SCR_02&festival_id=${project.festival_id}`}>축제 분석 보기</AppLink></div>}
      </section>
      {task && <section className="panel" ref={comparisonRef}><div className="panel-heading"><div><h2>기획서·후기 대조</h2><p className="heading-hint">{task.category_name} · {task.name}</p></div><span className="badge">부정 후기 {task.count}건 · {task.percent}%</span></div><div className="compare-columns"><div className="compare-column"><h3>등록 자료의 관련 내용</h3><p className="wr-compare-hint">이 과제와 같은 운영 항목으로 분류된 내용만 보여줘요.</p>{documentGroups.length ? documentGroups.map((doc, index) => <article className="document-excerpt" key={`${doc.title}-${index}`}><strong title={doc.title}>{doc.title}</strong>{doc.excerpts.length > 1 && <small>관련 조항 {doc.excerpts.length}개</small>}<blockquote>{doc.excerpts[0]}</blockquote></article>) : <div className="empty-state"><p>이 항목에 연결된 운영 자료가 없습니다.</p><button className="btn" onClick={() => navigate('/?screen=SCR_04')}>자료 등록하기</button></div>}</div><div className="compare-column"><h3>방문객 후기 근거</h3><ul className="quote-list">{task.reviews.map(review => <li key={review.review_id}><p>“<ReviewHighlight text={review.content} highlights={review.highlights} />”</p><small>{review.source} · {review.created_at}</small></li>)}</ul>{!task.reviews.length && <p>현재 조회한 표본에 이 문제의 후기 문장이 없습니다.</p>}<button type="button" className="text-button" onClick={() => setEvidence({ topic: task.category_name, tag: task.name, sentiment: '부정', channel: '전체' })}>후기 근거 더 보기 →</button></div></div></section>}
      <div className="wr-generation"><span>초안에 포함할 과제 <strong>{selected.length}개</strong><small>체크한 과제에 연결된 후기 근거만 사용해 초안을 작성합니다.</small></span><button className="btn primary" disabled={busy || !selected.length} onClick={generate}>{busy ? '초안을 작성하는 중…' : work.draft ? '선택한 과제로 초안 다시 생성 →' : '선택한 과제로 초안 작성 →'}</button></div>
    </DataRefreshFrame>}</div>}

    {evidence && <WorkspaceEvidence key={JSON.stringify(evidence)} festivalId={project.festival_id} initial={evidence} onClose={() => setEvidence(null)} />}
    {step === 'draft' && <section className="panel wr-draft"><div className="panel-heading"><div><h2>개선 기획안 초안</h2><p className="heading-hint">내용을 검토·수정한 후 제안서와 운영계획에 활용하세요.</p></div><div className="wr-actions"><button className="btn" disabled={busy} onClick={() => setStep('compare')}>과제 다시 선택</button>{work.draft && <>{getPlanAccess(user).isEnterprise && <button className="btn wr-request-review" disabled={busy || requestingReview} onClick={requestReview}>{requestingReview ? '요청 중…' : '검토 요청'}</button>}<button className="btn" onClick={copy}>초안 복사</button><button className="btn" onClick={download}>TXT 저장</button><button className="btn" onClick={print}>인쇄·PDF 저장</button></>}</div></div>{work.draft ? <textarea aria-label="개선 기획안 초안 편집" value={work.draft} onChange={event => setWork(previous => ({ ...previous, draft: event.target.value }))} /> : <div className="empty-state"><h3>초안에 포함할 과제를 선택해 주세요.</h3><p>기획서·후기 대조 단계에서 과제를 고른 뒤 초안을 작성할 수 있어요.</p><button className="btn" onClick={() => setStep('compare')}>과제 선택하기</button></div>}<div className="wr-draft-sync" role="status"><span>{draftSync.status === 'saved' ? '계정에 저장됨 · 다른 컴퓨터에서도 같은 초안을 불러옵니다.' : draftSync.status === 'saving' ? '계정에 저장 중…' : draftSync.status === 'loading' ? '계정 초안 확인 중…' : draftSync.status === 'local' ? '이 브라우저의 초안입니다. 현재 완성본을 계정에 저장해 주세요.' : '아직 계정에 저장되지 않은 변경사항이 있습니다.'}</span><button className="btn" type="button" disabled={['loading','saving'].includes(draftSync.status)} onClick={draftSync.save}>현재 초안 계정에 저장</button>{draftSync.error && <p role="alert">{draftSync.error}<button className="btn" type="button" onClick={draftSync.reload}>연결 다시 확인</button></p>}</div>{work.draft && <section className="wr-draft-evidence" aria-label="초안에 연결된 후기">
      <h3>이 초안에 사용한 후기</h3>
      <p>후기 코드를 누르면 오른쪽에서 원문과 출처를 확인할 수 있어요.</p>
      <div className="wr-review-links">{linkedReviewIds.map(id => <button className="btn" type="button" key={id} onClick={() => openDraftReview(id)} aria-label={`${id} 후기 근거 보기`}>{id} ↗</button>)}</div>
      {!linkedReviewIds.length && <p>초안에 표시된 후기 코드가 없습니다. 아래에서 코드를 검색해 보세요.</p>}
      <form className="wr-review-search" onSubmit={event => { event.preventDefault(); openDraftReview(reviewCode) }}>
        <label htmlFor="draft-review-code">후기 코드 검색</label>
        <div><input id="draft-review-code" value={reviewCode} maxLength={100} onChange={event => { setReviewCode(event.target.value); setReviewCodeError('') }} placeholder="예: REV_SJ_0040" aria-describedby={reviewCodeError ? 'draft-review-code-error' : undefined} /><button className="btn" type="submit">후기 찾기</button></div>
        {reviewCodeError && <p id="draft-review-code-error" role="alert">{reviewCodeError}</p>}
        <small>이 프로젝트의 참고 축제에 등록된 후기를 검색합니다.</small>
      </form>
    </section>}<p className="wr-draft-note">과제를 다시 선택해 새로 생성하기 전까지 현재 초안은 그대로 유지됩니다.</p></section>}
  </>
}
