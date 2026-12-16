import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_RESUME_ROW_LIMITS,
  getResumeHistoryPageRows,
  getResumeRowLimits,
  getResumeRowMaximum,
  getResumeSecondPageHeight,
  getResumeTextBoxHeight,
  isResumeRowLimits,
} from '../src/utils/resumeLayout.ts'

test('旧書類は従来の行数とページ割り当てにフォールバックする', () => {
  const limits = getResumeRowLimits({})
  assert.deepEqual(limits, { history: 18, qualifications: 7, motivation: 10, personalRequests: 9 })
  assert.deepEqual(getResumeHistoryPageRows(limits.history), [15, 6])
  assert.equal(getResumeTextBoxHeight('motivation', limits.motivation), 68)
  assert.equal(getResumeTextBoxHeight('personalRequests', limits.personalRequests), 63)
  assert.equal(isResumeRowLimits(limits), true)
})

test('他の項目の行数を減らすと上限を増やせる', () => {
  const limits = { ...DEFAULT_RESUME_ROW_LIMITS, history: 10, qualifications: 3 }
  assert.equal(isResumeRowLimits(limits), true)
  assert.deepEqual(getResumeHistoryPageRows(limits.history), [13, 0])
  assert.ok(getResumeRowMaximum(limits, 'motivation') > 10)
  assert.ok(getResumeSecondPageHeight(limits) < getResumeSecondPageHeight(DEFAULT_RESUME_ROW_LIMITS))
})

test('各設定の最大値は2ページ目の予算内であり、もう1行増やすと無効になる', () => {
  for (const field of Object.keys(DEFAULT_RESUME_ROW_LIMITS)) {
    const max = getResumeRowMaximum(DEFAULT_RESUME_ROW_LIMITS, field)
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
