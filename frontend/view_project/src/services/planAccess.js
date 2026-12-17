export function isFreePlan(user) {
  return !!user && String(user.plan_type || '').toUpperCase() === 'FREE'
}

export function getPlanAccess(user) {
  const planType = String(user?.plan_type || 'FREE').toUpperCase()
  const subscriptionMode = String(user?.subscription_mode || '').toUpperCase()

  const isFree = planType === 'FREE'
  const isEnterprise = planType === 'ENTERPRISE'
  // 기존 PROJECT 계정도 단건 이용 Pro로 자연스럽게 이어서 표시한다.
  const isProSingle = planType === 'PROJECT' || (planType === 'PRO' && subscriptionMode === 'SINGLE')
  const isProRecurring = planType === 'PRO' && subscriptionMode === 'RECURRING'

  return {
    planType,
    subscriptionMode,
    isFree,
    isEnterprise,
    isProSingle,
    isProRecurring,
    canUseWorkspace: !isFree,
    canUseProTools: isProRecurring || isEnterprise,
  }
}

export function getPlanLabel(user) {
  const access = getPlanAccess(user)

  if (access.isFree) return 'Free'
  if (access.isProSingle) return 'Pro · 행사 단건 이용'
  if (access.isProRecurring) return 'Pro · 정기 이용'
  if (access.isEnterprise) return 'Enterprise'

  return 'Pro'
}
