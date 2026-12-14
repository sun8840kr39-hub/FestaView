const valid = value => typeof value === 'number' && Number.isFinite(value) && value >= 0
export function sentimentCounts(total, positive, negative) {
  const knownTotal = valid(total)
  const knownPositive = knownTotal && valid(positive) && positive <= total
  const knownNegative = knownTotal && valid(negative) && negative <= total
  const consistent = knownPositive && knownNegative && positive + negative <= total
  const ratio = count => knownTotal && total > 0 && valid(count) && count <= total ? Number((count / total * 100).toFixed(1)) : null
  return {
    positive: knownPositive ? positive : null,
    negative: knownNegative ? negative : null,
    other: consistent ? total - positive - negative : null,
    positiveRatio: knownPositive ? ratio(positive) : null,
    negativeRatio: knownNegative ? ratio(negative) : null,
    otherRatio: consistent ? ratio(total - positive - negative) : null,
  }
}
export const displayRatio = value => value === null ? '—' : value.toFixed(1)
