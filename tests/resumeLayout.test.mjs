import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_RESUME_ROW_LIMITS,
  getResumeHistoryPageRows,
  getResumeRowLimits,
  getResumeSecondPageHeight,
  getResumeTextBoxHeight,
  isResumeRowLimits,
} from '../src/utils/resumeLayout.ts'

test('行数設定がなければ従来の枠の高さとページ割り当てで1行多く入力できる', () => {
  const limits = getResumeRowLimits({ resumeTemplateVersion: 1 })
  assert.deepEqual(limits, { history: 18, qualifications: 7, motivation: 11, personalRequests: 10 })
  assert.deepEqual(getResumeHistoryPageRows(limits.history), [15, 6])
  assert.equal(getResumeTextBoxHeight('motivation', limits.motivation), 68)
  assert.equal(getResumeTextBoxHeight('personalRequests', limits.personalRequests), 63)
  assert.equal(isResumeRowLimits(limits), true)
})

test('保存済みのカスタム設定は枠の高さを保って1行増え、新形式で保存しても再加算されない', () => {
  const legacy = { history: 12, qualifications: 5, motivation: 1, personalRequests: 10 }
  assert.equal(isResumeRowLimits(legacy, 1), true)
  const limits = getResumeRowLimits({ resumeTemplateVersion: 1, resumeRowLimits: legacy })
  assert.deepEqual(limits, { history: 12, qualifications: 5, motivation: 2, personalRequests: 11 })
  const lineHeight = 15 * 25.4 / 72
  assert.equal(getResumeTextBoxHeight('motivation', limits.motivation), 68 + (legacy.motivation - 10) * lineHeight)
  assert.equal(getResumeTextBoxHeight('personalRequests', limits.personalRequests), 63 + (legacy.personalRequests - 9) * lineHeight)
  assert.deepEqual(getResumeRowLimits({ resumeTemplateVersion: 2, resumeRowLimits: limits }), limits)
})

test('他の項目の行数を減らすと上限を増やせる', () => {
  const limits = { ...DEFAULT_RESUME_ROW_LIMITS, history: 10, qualifications: 3 }
  assert.equal(isResumeRowLimits(limits), true)
  assert.deepEqual(getResumeHistoryPageRows(limits.history), [13, 0])
  assert.equal(isResumeRowLimits({ ...limits, motivation: limits.motivation + 1 }), true)
  assert.ok(getResumeSecondPageHeight(limits) < getResumeSecondPageHeight(DEFAULT_RESUME_ROW_LIMITS))
})

test('各設定の最大値は2ページ目の予算内であり、もう1行増やすと無効になる', () => {
  for (const field of Object.keys(DEFAULT_RESUME_ROW_LIMITS)) {
    let max = DEFAULT_RESUME_ROW_LIMITS[field]
    while (isResumeRowLimits({ ...DEFAULT_RESUME_ROW_LIMITS, [field]: max + 1 })) max++
    assert.equal(isResumeRowLimits({ ...DEFAULT_RESUME_ROW_LIMITS, [field]: max }), true)
    assert.equal(isResumeRowLimits({ ...DEFAULT_RESUME_ROW_LIMITS, [field]: max + 1 }), false)
  }
})

test('不正な行数や2ページを超える設定は受け付けない', () => {
  for (const invalid of [0, -1, 1.5, NaN, Infinity, '10', 999]) {
    assert.equal(isResumeRowLimits({ ...DEFAULT_RESUME_ROW_LIMITS, motivation: invalid }), false)
  }
  assert.equal(isResumeRowLimits({ history: 18 }), false)
  assert.equal(isResumeRowLimits(null), false)
})
