export function isFreePlan(user) {
  return !!user && String(user.plan_type || '').toUpperCase() === 'FREE'
}
