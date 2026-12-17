import { workspaceApi } from './workspace'

export const collaborationApi = {
  listOrganizations: options => workspaceApi('/orgs', options),
  createOrganization: (name, options) => workspaceApi('/orgs', { ...options, method: 'POST', body: { name } }),
  listOrganizationMembers: (orgId, options) => workspaceApi(`/orgs/${encodeURIComponent(orgId)}/members`, options),
  inviteOrganizationMember: (orgId, email, role, options) => workspaceApi(`/orgs/${encodeURIComponent(orgId)}/invitations`, { ...options, method: 'POST', body: { email, role } }),
  acceptInvitation: (inviteId, options) => workspaceApi(`/orgs/invitations/${encodeURIComponent(inviteId)}/accept`, { ...options, method: 'POST' }),
  updateOrganizationMemberRole: (orgId, memberId, role, options) => workspaceApi(`/orgs/${encodeURIComponent(orgId)}/members/${encodeURIComponent(memberId)}`, { ...options, method: 'PATCH', body: { role } }),
  removeOrganizationMember: (orgId, memberId, options) => workspaceApi(`/orgs/${encodeURIComponent(orgId)}/members/${encodeURIComponent(memberId)}`, { ...options, method: 'DELETE' }),

  listProjects: (userId, options) => workspaceApi(`/projects?user_id=${encodeURIComponent(userId)}`, options),
  listProjectMembers: (projectId, options) => workspaceApi(`/projects/${encodeURIComponent(projectId)}/members`, options),
  setProjectMember: (projectId, userId, role, options) => workspaceApi(`/projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(userId)}`, { ...options, method: 'PUT', body: { role } }),
  removeProjectMember: (projectId, userId, options) => workspaceApi(`/projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(userId)}`, { ...options, method: 'DELETE' }),

  listProjectActions: (projectId, options) => workspaceApi(`/projects/${encodeURIComponent(projectId)}/actions`, options),
  updateReviewStatus: (projectId, actionId, status, options) => workspaceApi(`/projects/${encodeURIComponent(projectId)}/actions/${encodeURIComponent(actionId)}/review-status`, { ...options, method: 'PATCH', body: { status } }),
  listComments: (projectId, actionId, options) => workspaceApi(`/projects/${encodeURIComponent(projectId)}/actions/${encodeURIComponent(actionId)}/comments`, options),
  addComment: (projectId, actionId, content, options) => workspaceApi(`/projects/${encodeURIComponent(projectId)}/actions/${encodeURIComponent(actionId)}/comments`, { ...options, method: 'POST', body: { content } }),
  listHistory: (projectId, options) => workspaceApi(`/projects/${encodeURIComponent(projectId)}/history?limit=80`, options),
}
