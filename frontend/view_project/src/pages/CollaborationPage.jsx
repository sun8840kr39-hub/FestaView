import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../services/auth'
import { collaborationApi } from '../services/collaboration'
import { getPlanAccess } from '../services/planAccess'
import './CollaborationPage.css'

const TABS = [
  ['overview', '협업 현황'],
  ['projects', '팀 프로젝트'],
  ['members', '팀원 · 권한'],
  ['reviews', '검토 · 승인'],
  ['history', '변경 이력'],
]

const ROLE_LABELS = { admin: '관리자', editor: '편집자', viewer: '열람자' }
const ROLE_DESCRIPTIONS = {
  admin: '팀원·권한 관리와 최종 승인을 할 수 있어요.',
  editor: '자료와 초안을 수정하고 검토를 요청할 수 있어요.',
  viewer: '프로젝트와 결과를 열람할 수 있어요.',
}
const REVIEW_CLASS = { '작성 중': 'draft', '검토 요청': 'review', '보완 요청': 'changes', '승인': 'approved' }

function formatDate(value) {
  if (!value) return '기록 없음'
  const date = new Date(String(value).replace(' ', 'T') + (String(value).includes('Z') ? '' : 'Z'))
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)
}

function initials(name, email) {
  return Array.from((name || email || '?').trim())[0] || '?'
}

function EmptyState({ title, description, action }) {
  return <div className="collab-empty"><span className="collab-empty-icon">◇</span><strong>{title}</strong><p>{description}</p>{action}</div>
}

function StatusPill({ status }) {
  return <span className={`collab-status ${REVIEW_CLASS[status] || 'neutral'}`}>{status || '상태 없음'}</span>
}

export default function CollaborationPage({ guideOpen = false, onCloseGuide = () => {} }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const access = getPlanAccess(user)
  const [tab, setTab] = useState('overview')
  const [orgs, setOrgs] = useState([])
  const [selectedOrgId, setSelectedOrgId] = useState('')
  const [members, setMembers] = useState([])
  const [projects, setProjects] = useState([])
  const [projectMembers, setProjectMembers] = useState({})
  const [projectActions, setProjectActions] = useState({})
  const [histories, setHistories] = useState({})
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState(null)
  const [busyKey, setBusyKey] = useState('')
  const [orgName, setOrgName] = useState(user?.org_name || '')
  const [invite, setInvite] = useState({ email: '', role: 'viewer' })
  const [projectQuery, setProjectQuery] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [selectedActionId, setSelectedActionId] = useState('')
  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')

  const selectedOrg = orgs.find(org => org.org_id === selectedOrgId) || orgs[0] || null
  const activeMembers = members.filter(member => member.status === 'active')
  const invitedMembers = members.filter(member => member.status !== 'active')
  const isOrgAdmin = selectedOrg?.my_role === 'admin'

  const loadBase = useCallback(async () => {
    if (!user?.user_id || !access.isEnterprise) return
    setLoading(true)
    setNotice(null)
    try {
      const [orgResult, projectResult] = await Promise.all([
        collaborationApi.listOrganizations(),
        collaborationApi.listProjects(user.user_id),
      ])
      const nextOrgs = orgResult.data || []
      const nextProjects = projectResult.data || []
      setOrgs(nextOrgs)
      setProjects(nextProjects)
      setSelectedOrgId(previous => nextOrgs.some(org => org.org_id === previous) ? previous : (nextOrgs[0]?.org_id || ''))
      setSelectedProjectId(previous => nextProjects.some(project => project.project_id === previous) ? previous : (nextProjects[0]?.project_id || ''))
    } catch (error) {
      setNotice({ type: 'error', text: error.message })
    } finally {
      setLoading(false)
    }
  }, [user?.user_id, access.isEnterprise])

  useEffect(() => { loadBase() }, [loadBase])

  useEffect(() => {
    if (!selectedOrg?.org_id || selectedOrg.member_status !== 'active') {
      setMembers([])
      return
    }
    const controller = new AbortController()
    collaborationApi.listOrganizationMembers(selectedOrg.org_id, { signal: controller.signal })
      .then(result => setMembers(result.data || []))
      .catch(error => { if (!controller.signal.aborted) setNotice({ type: 'error', text: error.message }) })
    return () => controller.abort()
  }, [selectedOrg?.org_id, selectedOrg?.member_status])

  useEffect(() => {
    if (!projects.length) {
      setProjectMembers({})
      setProjectActions({})
      setHistories({})
      return
    }
    const controller = new AbortController()
    Promise.all(projects.map(async project => {
      const [membersResult, actionsResult, historyResult] = await Promise.allSettled([
        collaborationApi.listProjectMembers(project.project_id, { signal: controller.signal }),
        collaborationApi.listProjectActions(project.project_id, { signal: controller.signal }),
        collaborationApi.listHistory(project.project_id, { signal: controller.signal }),
      ])
      return {
        projectId: project.project_id,
        members: membersResult.status === 'fulfilled' ? membersResult.value.data || [] : [],
        actions: actionsResult.status === 'fulfilled' ? actionsResult.value.data || [] : [],
        history: historyResult.status === 'fulfilled' ? historyResult.value.data || [] : [],
      }
    })).then(rows => {
      if (controller.signal.aborted) return
      setProjectMembers(Object.fromEntries(rows.map(row => [row.projectId, row.members])))
      setProjectActions(Object.fromEntries(rows.map(row => [row.projectId, row.actions])))
      setHistories(Object.fromEntries(rows.map(row => [row.projectId, row.history])))
    })
    return () => controller.abort()
  }, [projects])

  const refreshProject = useCallback(async projectId => {
    if (!projectId) return
    const [membersResult, actionsResult, historyResult] = await Promise.all([
      collaborationApi.listProjectMembers(projectId),
      collaborationApi.listProjectActions(projectId),
      collaborationApi.listHistory(projectId),
    ])
    setProjectMembers(previous => ({ ...previous, [projectId]: membersResult.data || [] }))
    setProjectActions(previous => ({ ...previous, [projectId]: actionsResult.data || [] }))
    setHistories(previous => ({ ...previous, [projectId]: historyResult.data || [] }))
  }, [])

  const activeOrgUserIds = useMemo(() => new Set(activeMembers.map(member => member.user_id).filter(Boolean)), [activeMembers])
  const teamProjects = useMemo(() => projects.filter(project => {
    if (activeOrgUserIds.has(project.user_id)) return true
    return (projectMembers[project.project_id] || []).some(member => activeOrgUserIds.has(member.user_id))
  }), [projects, projectMembers, activeOrgUserIds])
  const allActions = useMemo(() => teamProjects.flatMap(project => (projectActions[project.project_id] || []).map(action => ({ ...action, project }))), [teamProjects, projectActions])
  const reviewRequested = allActions.filter(item => item.review_status === '검토 요청').length
  const approved = allActions.filter(item => item.review_status === '승인').length
  const activity = useMemo(() => {
    const ordered = teamProjects
      .flatMap(project => (histories[project.project_id] || []).map(item => ({ ...item, project })))
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    return ordered.reduce((items, item) => {
      const previous = items[items.length - 1]
      const isSameReviewStatus = previous
        && item.target_type === 'review'
        && item.action_type === 'status_change'
        && previous.target_type === item.target_type
        && previous.action_type === item.action_type
        && previous.target_id === item.target_id
        && previous.project_id === item.project_id
        && previous.actor_id === item.actor_id
      if (isSameReviewStatus) {
        previous.groupedCount += 1
        return items
      }
      items.push({ ...item, groupedCount: 1 })
      return items
    }, []).slice(0, 6)
  }, [teamProjects, histories])
  const filteredProjects = teamProjects.filter(project => `${project.title} ${project.festival_name || ''}`.toLowerCase().includes(projectQuery.trim().toLowerCase()))
  const selectedProject = teamProjects.find(project => project.project_id === selectedProjectId) || teamProjects[0] || null
  const selectedProjectActions = selectedProject ? projectActions[selectedProject.project_id] || [] : []
  const selectedAction = selectedProjectActions.find(action => action.action_id === selectedActionId) || selectedProjectActions[0] || null
  const selectedProjectRole = selectedProject?.my_role || 'viewer'
  const canEditSelectedProject = ['admin', 'editor'].includes(selectedProjectRole)
  const canAdminSelectedProject = selectedProjectRole === 'admin'

  useEffect(() => {
    if (!selectedProjectActions.length) {
      setSelectedActionId('')
      return
    }
    setSelectedActionId(previous => selectedProjectActions.some(action => action.action_id === previous) ? previous : selectedProjectActions[0].action_id)
  }, [selectedProjectActions])

  useEffect(() => {
    if (!selectedProject || !selectedAction) {
      setComments([])
      return
    }
    const controller = new AbortController()
    collaborationApi.listComments(selectedProject.project_id, selectedAction.action_id, { signal: controller.signal })
      .then(result => setComments(result.data || []))
      .catch(() => setComments([]))
    return () => controller.abort()
  }, [selectedProject?.project_id, selectedAction?.action_id])

  const createOrganization = async event => {
    event.preventDefault()
    if (!orgName.trim()) return
    setBusyKey('create-org')
    setNotice(null)
    try {
      const result = await collaborationApi.createOrganization(orgName.trim())
      setNotice({ type: 'success', text: '조직 작업공간을 만들었어요.' })
      await loadBase()
      setSelectedOrgId(result.data.org_id)
    } catch (error) {
      setNotice({ type: 'error', text: error.message })
    } finally { setBusyKey('') }
  }

  const acceptInvitation = async () => {
    if (!selectedOrg?.member_id) return
    setBusyKey('accept-invite')
    try {
      await collaborationApi.acceptInvitation(selectedOrg.member_id)
      setNotice({ type: 'success', text: `${selectedOrg.name} 조직 초대를 수락했어요.` })
      await loadBase()
    } catch (error) { setNotice({ type: 'error', text: error.message }) }
    finally { setBusyKey('') }
  }

  const inviteMember = async event => {
    event.preventDefault()
    if (!selectedOrg || !invite.email.trim()) return
    setBusyKey('invite')
    setNotice(null)
    try {
      await collaborationApi.inviteOrganizationMember(selectedOrg.org_id, invite.email.trim(), invite.role)
      const result = await collaborationApi.listOrganizationMembers(selectedOrg.org_id)
      setMembers(result.data || [])
      setInvite({ email: '', role: 'viewer' })
      setNotice({ type: 'success', text: '팀원 초대를 등록했어요. 초대받은 계정이 수락하면 참여할 수 있어요.' })
    } catch (error) { setNotice({ type: 'error', text: error.message }) }
    finally { setBusyKey('') }
  }

  const changeOrgRole = async (member, role) => {
    if (!selectedOrg || role === member.role) return
    const memberKey = member.user_id || member.member_id
    setBusyKey(`org-role-${member.member_id}`)
    try {
      await collaborationApi.updateOrganizationMemberRole(selectedOrg.org_id, memberKey, role)
      const result = await collaborationApi.listOrganizationMembers(selectedOrg.org_id)
      setMembers(result.data || [])
      setNotice({ type: 'success', text: `${member.user_name || member.invite_email}님의 조직 역할을 변경했어요.` })
    } catch (error) { setNotice({ type: 'error', text: error.message }) }
    finally { setBusyKey('') }
  }

  const removeOrgMember = async member => {
    if (!selectedOrg) return
    const label = member.user_name || member.invite_email
    if (!window.confirm(`${label}님을 조직에서 제외할까요?\n프로젝트별 참여 권한이 남아 있다면 별도로 해제해 주세요.`)) return
    const memberKey = member.user_id || member.member_id
    setBusyKey(`remove-org-${member.member_id}`)
    try {
      await collaborationApi.removeOrganizationMember(selectedOrg.org_id, memberKey)
      setMembers(previous => previous.filter(item => item.member_id !== member.member_id))
      setNotice({ type: 'success', text: `${label}님을 조직에서 제외했어요.` })
    } catch (error) { setNotice({ type: 'error', text: error.message }) }
    finally { setBusyKey('') }
  }

  const setProjectRole = async (projectId, member, role) => {
    if (!member.user_id) return
    setBusyKey(`project-role-${projectId}-${member.user_id}`)
    try {
      await collaborationApi.setProjectMember(projectId, member.user_id, role)
      await refreshProject(projectId)
      setNotice({ type: 'success', text: `${member.user_name || member.invite_email}님의 프로젝트 권한을 ${ROLE_LABELS[role]}로 설정했어요.` })
    } catch (error) { setNotice({ type: 'error', text: error.message }) }
    finally { setBusyKey('') }
  }

  const removeProjectRole = async (projectId, member) => {
    if (!member.user_id) return
    setBusyKey(`project-remove-${projectId}-${member.user_id}`)
    try {
      await collaborationApi.removeProjectMember(projectId, member.user_id)
      await refreshProject(projectId)
      setNotice({ type: 'success', text: '프로젝트 참여 권한을 해제했어요.' })
    } catch (error) { setNotice({ type: 'error', text: error.message }) }
    finally { setBusyKey('') }
  }

  const updateReviewStatus = async status => {
    if (!selectedProject || !selectedAction) return
    setBusyKey(`review-${selectedAction.action_id}`)
    try {
      await collaborationApi.updateReviewStatus(selectedProject.project_id, selectedAction.action_id, status)
      await refreshProject(selectedProject.project_id)
      setNotice({ type: 'success', text: `검토 상태를 '${status}'(으)로 변경했어요.` })
    } catch (error) { setNotice({ type: 'error', text: error.message }) }
    finally { setBusyKey('') }
  }

  const addComment = async event => {
    event.preventDefault()
    if (!selectedProject || !selectedAction || !commentText.trim()) return
    setBusyKey('comment')
    try {
      await collaborationApi.addComment(selectedProject.project_id, selectedAction.action_id, commentText.trim())
      const result = await collaborationApi.listComments(selectedProject.project_id, selectedAction.action_id)
      setComments(result.data || [])
      setCommentText('')
      await refreshProject(selectedProject.project_id)
    } catch (error) { setNotice({ type: 'error', text: error.message }) }
    finally { setBusyKey('') }
  }

  if (!access.isEnterprise) return null

  if (loading) return <div className="fv-collab"><div className="collab-loading" role="status"><span></span><p>Enterprise 협업 공간을 불러오는 중이에요.</p></div></div>

  return <div className="fv-collab">
    {guideOpen && <div className="collab-guide-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onCloseGuide() }}><section className="collab-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="collab-guide-title"><button type="button" className="collab-guide-close" aria-label="협업 이용 안내 닫기" onClick={onCloseGuide}>×</button><span className="collab-kicker">ENTERPRISE COLLABORATION</span><h2 id="collab-guide-title">팀 작업공간 이용 안내</h2><p>조직 팀원을 초대하고, 프로젝트별로 관리자·편집자·열람자 권한을 나눈 뒤 초안 검토와 승인 이력을 함께 관리하는 공간입니다.</p><ol><li><strong>팀원 초대</strong><span>조직 팀원을 이메일로 초대하고 기본 역할을 지정합니다.</span></li><li><strong>프로젝트 권한</strong><span>참여 프로젝트별로 관리자·편집자·열람자 권한을 따로 설정합니다.</span></li><li><strong>검토·승인</strong><span>편집자가 검토를 요청하면 관리자가 승인 또는 보완 요청을 남길 수 있습니다.</span></li><li><strong>변경 이력</strong><span>권한 변경, 의견 등록, 검토 상태 변경 기록을 프로젝트별로 확인합니다.</span></li></ol><button type="button" className="collab-primary" onClick={onCloseGuide}>확인했어요</button></section></div>}
    <div className="collab-breadcrumb"><button type="button" onClick={() => navigate('/?screen=SCR_04')}>내 축제 작업실</button><span>›</span><strong>팀 작업공간</strong></div>

    <header className="collab-hero">
      <div>
        <div className="collab-eyebrow"><span>ENTERPRISE</span> 팀 작업공간</div>
        <h1>팀 작업공간</h1>
        <p>프로젝트와 팀원을 한곳에서 연결하고, 초안 검토부터 승인·변경 이력까지 함께 관리하세요.</p>
      </div>
      {orgs.length > 1 && <div className="collab-hero-actions">
        {orgs.length > 1 && <label className="collab-org-select"><span>조직 선택</span><select value={selectedOrgId} onChange={event => setSelectedOrgId(event.target.value)}>{orgs.map(org => <option key={org.org_id} value={org.org_id}>{org.name}</option>)}</select></label>}
      </div>}
    </header>

    {notice && <div className={`collab-notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}><span>{notice.type === 'error' ? '!' : '✓'}</span><p>{notice.text}</p><button type="button" aria-label="알림 닫기" onClick={() => setNotice(null)}>×</button></div>}

    {!orgs.length ? <section className="collab-create-org">
      <div className="collab-create-copy"><span className="collab-create-icon">◎</span><div><strong>첫 조직 작업공간을 만들어 주세요.</strong><p>조직을 만들면 팀원을 초대하고, 프로젝트별 역할과 검토 흐름을 관리할 수 있어요.</p></div></div>
      <form onSubmit={createOrganization}><label>조직 이름<input value={orgName} onChange={event => setOrgName(event.target.value)} placeholder="예: 얼렁뚝딱 축제기획팀" maxLength={120} /></label><button className="collab-primary" disabled={!orgName.trim() || busyKey === 'create-org'}>{busyKey === 'create-org' ? '만드는 중…' : '조직 작업공간 만들기'}</button></form>
    </section> : selectedOrg?.member_status !== 'active' ? <section className="collab-invite-accept"><span className="collab-create-icon">✦</span><div><strong>{selectedOrg?.name}에서 협업 초대를 보냈어요.</strong><p>초대를 수락하면 조직 프로젝트와 검토 흐름에 참여할 수 있습니다.</p></div><button className="collab-primary" onClick={acceptInvitation} disabled={busyKey === 'accept-invite'}>{busyKey === 'accept-invite' ? '수락 중…' : '초대 수락하기'}</button></section> : <>
      <section className="collab-org-card">
        <div className="collab-org-mark">FV</div>
        <div className="collab-org-copy"><span>현재 조직</span><h2>{selectedOrg.name}</h2><p>내 역할 · {ROLE_LABELS[selectedOrg.my_role] || selectedOrg.my_role}</p></div>
        <div className="collab-org-meta"><span className="collab-enterprise-badge">Enterprise</span><small>팀 협업 이용 중</small></div>
      </section>

      <section className="collab-stats" aria-label="조직 협업 현황">
        <article><span>팀 프로젝트</span><strong>{teamProjects.length}</strong><small>현재 조직에서 함께 쓰는 프로젝트</small></article>
        <article><span>참여 팀원</span><strong>{activeMembers.length}</strong><small>{invitedMembers.length ? `초대 대기 ${invitedMembers.length}명` : '활성 팀원'}</small></article>
        <article><span>검토 대기</span><strong>{reviewRequested}</strong><small>관리자 확인이 필요한 초안</small></article>
        <article><span>승인 완료</span><strong>{approved}</strong><small>협업 검토를 마친 초안</small></article>
      </section>

      <nav className="collab-tabs" aria-label="Enterprise 협업 메뉴">{TABS.map(([key, label]) => <button key={key} type="button" className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{label}</button>)}</nav>

      {tab === 'overview' && <div className="collab-dashboard-grid">
        <section className="collab-panel collab-span-2">
          <div className="collab-panel-head"><div><span className="collab-kicker">TEAM PROJECTS</span><h2>진행 중인 팀 프로젝트</h2></div><button type="button" className="collab-link-button" onClick={() => setTab('projects')}>전체 보기 →</button></div>
          {teamProjects.length ? <div className="collab-project-list">{teamProjects.slice(0, 4).map(project => {
            const actionRows = projectActions[project.project_id] || []
            const pending = actionRows.filter(action => action.review_status === '검토 요청').length
            const memberCount = (projectMembers[project.project_id] || []).length
            return <button type="button" className="collab-project-row" key={project.project_id} onClick={() => { setSelectedProjectId(project.project_id); setTab('projects') }}>
              <span className="collab-project-icon">▣</span><span className="collab-project-main"><strong>{project.title}</strong><small>{project.festival_name || '참고 축제 미지정'} · {ROLE_LABELS[project.my_role] || project.my_role}</small></span><span className="collab-project-info"><em>{memberCount}명 참여</em>{pending > 0 ? <b>{pending}건 검토 대기</b> : <b className="quiet">검토 대기 없음</b>}</span><span className="collab-chevron">›</span>
            </button>
          })}</div> : <EmptyState title="아직 팀 프로젝트가 없어요." description="기존 작업실에서 프로젝트를 만든 뒤 팀원을 연결해 협업 프로젝트로 사용할 수 있어요." action={<button className="collab-primary" onClick={() => navigate('/?screen=SCR_04&start=1')}>새 프로젝트 시작</button>} />}
          {reviewRequested > 0 && <button type="button" className="collab-review-callout" onClick={() => setTab('reviews')}><StatusPill status="검토 요청" /><span><strong>검토 요청 {reviewRequested}건이 있어요.</strong><small>확인 후 승인하거나 보완 요청을 남겨 주세요.</small></span><em>검토함 →</em></button>}
        </section>
        <section className="collab-panel collab-span-2">
          <div className="collab-panel-head"><div><span className="collab-kicker">RECENT ACTIVITY</span><h2>최근 협업 활동</h2></div><button type="button" className="collab-link-button" onClick={() => setTab('history')}>변경 이력 →</button></div>
          {activity.length ? <ol className="collab-activity">{activity.map(item => <li key={`${item.project_id}-${item.history_id}`}><span className="collab-activity-dot"></span><div><strong>{item.actor_name || '팀원'}</strong><p>{item.summary}{item.groupedCount > 1 && <span className="collab-activity-summary-count">이전 상태 변경 {item.groupedCount - 1}건 묶음</span>}</p><small>{item.project.title} · {formatDate(item.created_at)}</small></div></li>)}</ol> : <EmptyState title="아직 기록된 협업 활동이 없어요." description="팀원 권한 변경, 초안 검토와 의견 작성이 시작되면 이곳에 자동으로 쌓입니다." />}
        </section>
      </div>}

      {tab === 'projects' && <section className="collab-panel collab-page-panel">
        <div className="collab-panel-head collab-project-toolbar"><div><span className="collab-kicker">TEAM PROJECTS</span><h2>팀 프로젝트</h2><p>내가 소유하거나 참여 중인 프로젝트를 열고, 프로젝트별 협업 인원을 관리하세요.</p></div><div><input aria-label="팀 프로젝트 검색" value={projectQuery} onChange={event => setProjectQuery(event.target.value)} placeholder="프로젝트명 또는 축제명 검색" /><button className="collab-primary" onClick={() => navigate('/?screen=SCR_04&start=1')}>＋ 새 프로젝트</button></div></div>
        {filteredProjects.length ? <div className="collab-project-cards">{filteredProjects.map(project => {
          const membersForProject = projectMembers[project.project_id] || []
          const actionsForProject = projectActions[project.project_id] || []
          const pending = actionsForProject.filter(action => action.review_status === '검토 요청').length
          return <article className="collab-project-card" key={project.project_id}><div className="collab-project-card-top"><span className="collab-role role-viewer">{ROLE_LABELS[project.my_role] || project.my_role}</span><span>{project.stage || '등록'}</span></div><h3>{project.title}</h3><p>{project.festival_name || '참고 축제 미지정'}</p><dl><div><dt>참여 인원</dt><dd>{membersForProject.length}명</dd></div><div><dt>개선 초안</dt><dd>{actionsForProject.length}건</dd></div><div><dt>검토 대기</dt><dd>{pending}건</dd></div></dl><div className="collab-card-actions"><button type="button" onClick={() => navigate(`/?screen=SCR_05&project_id=${encodeURIComponent(project.project_id)}`)}>작업실 열기</button><button type="button" className="primary-ghost" onClick={() => { setSelectedProjectId(project.project_id); setTab('members') }}>권한 관리</button></div></article>
        })}</div> : <EmptyState title="검색 결과가 없어요." description="프로젝트 이름이나 참고 축제명을 다시 확인해 주세요." />}
      </section>}

      {tab === 'members' && <div className="collab-members-grid">
        <section className="collab-panel">
          <div className="collab-panel-head"><div><span className="collab-kicker">ORGANIZATION MEMBERS</span><h2>조직 팀원</h2><p>조직 기본 역할은 협업 공간의 관리 범위를 정합니다.</p></div></div>
          {isOrgAdmin && <><div className="collab-invite-heading"><strong>팀원 초대</strong><small>초대받은 계정이 수락한 뒤 조직과 프로젝트에 참여할 수 있어요.</small></div><form className="collab-invite-form" onSubmit={inviteMember}><label><span>팀원 이메일</span><input type="email" value={invite.email} onChange={event => setInvite(previous => ({ ...previous, email: event.target.value }))} placeholder="team@company.com" required /></label><label><span>조직 역할</span><select value={invite.role} onChange={event => setInvite(previous => ({ ...previous, role: event.target.value }))}><option value="viewer">열람자</option><option value="editor">편집자</option><option value="admin">관리자</option></select></label><button className="collab-primary" disabled={busyKey === 'invite'}>{busyKey === 'invite' ? '초대 중…' : '초대 보내기'}</button></form></>}
          <div className="collab-member-list">{members.map(member => <article key={member.member_id} className="collab-member-row"><span className="collab-avatar">{initials(member.user_name, member.invite_email)}</span><div className="collab-member-main"><strong>{member.user_name || (member.status === 'active' ? '이름 미등록' : '초대 대기')}</strong><small>{member.invite_email}</small></div><span className={`collab-member-state ${member.status}`}>{member.status === 'active' ? '참여 중' : '초대 대기'}</span>{isOrgAdmin && member.user_id !== user.user_id ? <select aria-label={`${member.user_name || member.invite_email} 조직 역할`} value={member.role} disabled={busyKey === `org-role-${member.member_id}`} onChange={event => changeOrgRole(member, event.target.value)}><option value="admin">관리자</option><option value="editor">편집자</option><option value="viewer">열람자</option></select> : <span className={`collab-role role-${member.role}`}>{ROLE_LABELS[member.role]}</span>}{isOrgAdmin && member.user_id !== user.user_id && <button type="button" className="collab-remove" disabled={busyKey === `remove-org-${member.member_id}`} onClick={() => removeOrgMember(member)}>제외</button>}</article>)}</div>
        </section>
        <section className="collab-panel">
          <div className="collab-panel-head"><div><span className="collab-kicker">PROJECT ACCESS</span><h2>프로젝트별 참여 권한</h2><p>열람자는 직접 API 요청으로도 수정·삭제가 차단됩니다.</p></div></div>
          <details className="collab-role-help"><summary>역할별 권한 안내</summary><div>{Object.entries(ROLE_LABELS).map(([role, label]) => <div className="collab-role-guide" key={role}><span className={`collab-role role-${role}`}>{label}</span><p>{ROLE_DESCRIPTIONS[role]}</p></div>)}</div></details>
          {teamProjects.length ? <><label className="collab-project-select"><span>권한을 설정할 프로젝트</span><select value={selectedProject?.project_id || ''} onChange={event => setSelectedProjectId(event.target.value)}>{teamProjects.map(project => <option key={project.project_id} value={project.project_id}>{project.title}</option>)}</select></label>{selectedProject && <div className="collab-project-member-grid">{activeMembers.map(member => {
            const current = (projectMembers[selectedProject.project_id] || []).find(item => item.user_id === member.user_id)
            const isOwner = current?.is_owner
            return <article key={member.member_id}><div><span className="collab-avatar">{initials(member.user_name, member.invite_email)}</span><span><strong>{member.user_name || member.invite_email}</strong><small>{member.invite_email}</small></span></div>{!member.user_id ? <em>초대 수락 후 설정 가능</em> : isOwner ? <span className="collab-role role-admin">프로젝트 소유자</span> : canAdminSelectedProject ? <div className="collab-inline-role"><select value={current?.role || ''} onChange={event => event.target.value && setProjectRole(selectedProject.project_id, member, event.target.value)} disabled={busyKey.includes(`${selectedProject.project_id}-${member.user_id}`)}><option value="">참여 안 함</option><option value="viewer">열람자</option><option value="editor">편집자</option><option value="admin">관리자</option></select>{current && <button type="button" onClick={() => removeProjectRole(selectedProject.project_id, member)} aria-label="프로젝트 참여 해제">×</button>}</div> : <span className={`collab-role role-${current?.role || 'viewer'}`}>{current ? ROLE_LABELS[current.role] : '참여 안 함'}</span>}</article>
          })}</div>}</> : <EmptyState title="권한을 설정할 프로젝트가 없어요." description="내 축제 작업실에서 프로젝트를 먼저 만들어 주세요." action={<button className="collab-primary" onClick={() => navigate('/?screen=SCR_04&start=1')}>새 프로젝트 시작</button>} />}
        </section>
      </div>}

      {tab === 'reviews' && <section className="collab-panel collab-review-workspace">
        <div className="collab-panel-head"><div><span className="collab-kicker">REVIEW & APPROVAL</span><h2>초안 검토 · 승인</h2><p>작성자가 검토를 요청하고, 관리자가 승인 또는 보완 요청을 남기는 흐름입니다.</p></div></div>
        {teamProjects.length ? <div className="collab-review-layout"><aside><label>프로젝트<select value={selectedProject?.project_id || ''} onChange={event => setSelectedProjectId(event.target.value)}>{teamProjects.map(project => <option key={project.project_id} value={project.project_id}>{project.title}</option>)}</select></label><div className="collab-action-list">{selectedProjectActions.map(action => <button type="button" className={selectedAction?.action_id === action.action_id ? 'active' : ''} key={action.action_id} onClick={() => setSelectedActionId(action.action_id)}><StatusPill status={action.review_status} /><strong>{action.action_title || '제목 없는 초안'}</strong><small>{action.category_name || '운영 과제'}</small></button>)}</div></aside><div className="collab-review-detail">{selectedAction ? <><div className="collab-review-title"><div><StatusPill status={selectedAction.review_status} /><h3>{selectedAction.action_title || '제목 없는 초안'}</h3><p>{selectedProject?.title} · 내 권한 {ROLE_LABELS[selectedProjectRole]}</p></div><div className="collab-review-actions">{canEditSelectedProject && selectedAction.review_status !== '검토 요청' && selectedAction.review_status !== '승인' && <button type="button" className="collab-primary" disabled={busyKey.startsWith('review-')} onClick={() => updateReviewStatus('검토 요청')}>검토 요청</button>}{canAdminSelectedProject && selectedAction.review_status === '검토 요청' && <><button type="button" className="collab-secondary" disabled={busyKey.startsWith('review-')} onClick={() => updateReviewStatus('보완 요청')}>보완 요청</button><button type="button" className="collab-primary" disabled={busyKey.startsWith('review-')} onClick={() => updateReviewStatus('승인')}>승인</button></>}{canEditSelectedProject && selectedAction.review_status === '승인' && <button type="button" className="collab-secondary" disabled={busyKey.startsWith('review-')} onClick={() => updateReviewStatus('작성 중')}>작성 중으로 되돌리기</button>}</div></div><div className="collab-draft-preview"><span>현재 초안</span><p>{selectedAction.effective_draft || selectedAction.edited_draft || selectedAction.ai_draft || '아직 생성된 초안 내용이 없습니다.'}</p></div><section className="collab-comments"><h4>검토 의견 <span>{comments.length}</span></h4>{comments.length ? <div>{comments.map(comment => <article key={comment.comment_id}><span className="collab-avatar">{initials(comment.author_name)}</span><div><strong>{comment.author_name || '팀원'}</strong><small>{formatDate(comment.created_at)}</small><p>{comment.content}</p></div></article>)}</div> : <p className="collab-muted">아직 등록된 검토 의견이 없습니다.</p>}{canEditSelectedProject && <form onSubmit={addComment}><textarea value={commentText} onChange={event => setCommentText(event.target.value)} placeholder="보완할 내용이나 확인 의견을 남겨 주세요." maxLength={2000} /><button className="collab-primary" disabled={!commentText.trim() || busyKey === 'comment'}>{busyKey === 'comment' ? '등록 중…' : '의견 등록'}</button></form>}</section></> : <EmptyState title="검토할 초안이 없어요." description="프로젝트 작업실에서 개선 과제를 생성하면 검토 목록에 표시됩니다." />}</div></div> : <EmptyState title="협업 프로젝트가 없어요." description="프로젝트를 만든 뒤 검토 흐름을 시작할 수 있어요." />}
      </section>}

      {tab === 'history' && <section className="collab-panel collab-page-panel">
        <div className="collab-panel-head collab-history-head"><div><span className="collab-kicker">CHANGE HISTORY</span><h2>변경 이력</h2><p>누가, 언제, 어떤 내용을 변경했는지 프로젝트별로 확인합니다.</p></div>{teamProjects.length > 0 && <select aria-label="변경 이력 프로젝트" value={selectedProject?.project_id || ''} onChange={event => setSelectedProjectId(event.target.value)}>{teamProjects.map(project => <option key={project.project_id} value={project.project_id}>{project.title}</option>)}</select>}</div>
        {selectedProject && (histories[selectedProject.project_id] || []).length ? <ol className="collab-history-list">{(histories[selectedProject.project_id] || []).map(item => <li key={item.history_id}><div className="collab-history-time"><strong>{formatDate(item.created_at)}</strong><span>{item.action_type}</span></div><span className="collab-activity-dot"></span><div><strong>{item.actor_name || item.actor_id}</strong><p>{item.summary}</p><small>{item.target_type}{item.target_id ? ` · ${item.target_id}` : ''}</small></div></li>)}</ol> : <EmptyState title="아직 변경 이력이 없어요." description="팀원 권한 변경, 초안 검토, 의견 작성 등 협업 작업이 발생하면 자동으로 기록됩니다." />}
      </section>}
    </>}
  </div>
}
