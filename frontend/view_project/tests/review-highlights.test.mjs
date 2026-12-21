import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sentimentSegments } from '../src/utils/sentimentHighlights.js'
import { enrichReviewHighlights } from '../src/services/reviewHighlights.js'

test('renders both polarities after an emoji, preserves the original, rejects misaligned and neutral highlights', () => {
  const text = '🍜 맛있고 주차는 혼잡했어요.'
  const highlights = [
    { start: 3, end: 5, text: '맛있', polarity: '긍정' },
    { start: 11, end: 13, text: '혼잡', polarity: '부정' },
    { start: 0, end: 2, text: '🍜', polarity: '중립' },
    { start: 5, end: 7, text: '혼잡', polarity: '부정' },
  ]
  const segments = sentimentSegments(text, highlights)
  assert.equal(segments.map(s => s.text).join(''), text)
  assert.deepEqual(segments.filter(s => s.polarity), [
    { text: '맛있', polarity: 'positive' },
    { text: '혼잡', polarity: 'negative' },
  ])
})

test('uses inline server highlights without a second fetch, including genuine neutral results', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async () => { throw new Error('unexpected POST') }
  try {
    const rows = [{ review_id: 'a', content: '친절', highlights: [{ start: 0, end: 2, text: '친절', polarity: '긍정' }] },
      { review_id: 'b', content: '기다리던 축제', highlights: [] }]
    let fetchCount = 0
    globalThis.fetch = async () => { fetchCount++; throw new Error('unexpected POST') }
    assert.deepEqual(await enrichReviewHighlights(rows), rows)
    assert.equal(fetchCount, 0)
  } finally { globalThis.fetch = original }
})

test('a failed legacy batch does not remove highlights from later batches', async () => {
  const original = globalThis.fetch
  const originalWarn = console.warn
  let calls = 0
  console.warn = () => {}
  globalThis.fetch = async () => {
    calls++
    if (calls === 1) return { ok: false, json: async () => ({ ok: false }) }
    return { ok: true, json: async () => ({ ok: true, data: [{ highlights: [{ start: 0, end: 2, text: '혼잡', polarity: '부정' }], sentiment_score: -2 }] }) }
  }
  try {
    const rows = Array.from({ length: 201 }, (_, i) => ({ review_id: String(i), content: '혼잡' }))
    const enriched = await enrichReviewHighlights(rows)
    assert.equal(calls, 2)
    assert.equal(enriched[0].highlights, undefined)
    assert.equal(enriched[200].highlights[0].text, '혼잡')
  } finally {
    globalThis.fetch = original
    console.warn = originalWarn
  }
})
