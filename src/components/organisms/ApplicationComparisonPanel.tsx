/**
 * @file 応募案件を横に並べた比較表を表示し、比較項目と各セルの回答を編集できるようにする。
 */
import { useEffect, useMemo, useState } from 'react'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import TextField from '@mui/material/TextField'
import {
  comparisonAnswerKey, getComparisonCases, moveComparisonItem, updateComparisonAnswer,
  type ApplicationComparison, type ComparisonCase,
} from '../../data/applicationComparison'
import { selectionStages, type SelectionStage } from '../../data/applicationSelection'
import { readComparisonStages, type ComparisonStage } from '../../utils/comparisonStorage'
import type { DocumentFileItem } from '../../utils/workspaceStorage'
import RowActionButton from '../RowActionButton'
import { RowMoveButtons } from '../molecules/RowMoveButtons'
import './ApplicationComparisonPanel.css'

type PendingStage = { applicationCaseId: string; stage: SelectionStage }

type StageSnapshot = {
  directory: FileSystemDirectoryHandle
  cases: ComparisonCase[]
  stages: Map<string, ComparisonStage>
}

type Props = {
  directory: FileSystemDirectoryHandle
  files: readonly DocumentFileItem[]
  data: ApplicationComparison
  pendingStage: PendingStage | undefined
  dirty: boolean
  busy: boolean
  onChange: (update: (current: ApplicationComparison) => ApplicationComparison) => void
  onSave: () => void
  onOpenHome: () => void
}

/** 選考記録の段階を応募状況画面と同じ日本語のラベルに変換する。 */
function getStageLabel(stage: ComparisonStage | undefined) {
  if (stage === undefined) return '読み込み中'
  if (stage === 'unavailable') return '読込不可'
  return selectionStages.find(/** 記録の値に対応する段階名を選ぶ。 */ (option) => option.value === stage)?.label
}

/** 案件ごとの列と項目ごとの行を表示し、選考段階の参照と比較データの編集を扱う。 */
export function ApplicationComparisonPanel({ directory, files, data, pendingStage, dirty, busy, onChange, onSave, onOpenHome }: Props) {
  const cases = useMemo(/** 書類一覧から同じ応募案件をまとめ、比較対象の列を作る。 */ () => getComparisonCases(files), [files])
  const answers = useMemo(/** 各セルの回答を案件IDと項目IDで参照できるようにする。 */ () => new Map(
    data.answers.map(/** 回答をセルのキーと入力値の組に変換する。 */ (answer) =>
      [comparisonAnswerKey(answer.applicationCaseId, answer.itemId), answer.value]),
  ), [data.answers])
  const [snapshot, setSnapshot] = useState<StageSnapshot | null>(null)
  const [newItemId, setNewItemId] = useState<string | null>(null)
  const stages = snapshot?.directory === directory && snapshot.cases === cases ? snapshot.stages : undefined

  useEffect(/** 表示時や書類一覧の更新時に、現在の選考段階を読み込む。 */ () => {
    let active = true
    void readComparisonStages(directory, cases).then(/** 表示中の列に対応する読み込み結果を反映する。 */ (loaded) => {
      if (active) setSnapshot({ directory, cases, stages: loaded })
    })
    return /** 画面を離れた後の読込結果を無効にする。 */ () => { active = false }
  }, [directory, cases])

  /** 指定した位置または末尾に比較項目を追加し、新しい名前欄にフォーカスを移す。 */
  function addItem(index = data.items.length) {
    const id = crypto.randomUUID()
    onChange(/** 既存の項目と回答を保持して、指定位置に新しい行を挿入する。 */ (current) => ({
      ...current,
      items: [...current.items.slice(0, index), { id, name: '' }, ...current.items.slice(index)],
    }))
    setNewItemId(id)
  }

  /** 指定された比較項目の名前を変更し、回答の参照先となるIDを保持する。 */
  function renameItem(itemId: string, name: string) {
    onChange(/** 名前を変更した項目だけを置き換える。 */ (current) => ({
      ...current,
      items: current.items.map(/** 同じIDの項目に入力された名前を設定する。 */ (item) =>
        item.id === itemId ? { ...item, name } : item),
    }))
  }

  /** 上下移動ボタンの指定に従って比較項目の順序を更新する。 */
  function moveItem(index: number, direction: -1 | 1) {
    onChange(/** 回答を保持したまま比較項目の配列を並べ替える。 */ (current) => ({
      ...current, items: moveComparisonItem(current.items, index, direction),
    }))
  }

  /** 削除を確認し、指定した比較項目とその全案件分の回答を編集データから取り除く。 */
  function removeItem(itemId: string, itemLabel: string) {
    if (!window.confirm(`「${itemLabel}」と、この項目の回答を削除しますか？`)) return

    onChange(/** 同じ項目IDを持つ行と回答だけを削除する。 */ (current) => ({
      ...current,
      items: current.items.filter(/** 削除対象以外の比較項目を残す。 */ (item) => item.id !== itemId),
      answers: current.answers.filter(/** 削除対象以外の項目に対する回答を残す。 */ (answer) => answer.itemId !== itemId),
    }))
  }

  /** 応募案件と比較項目が一致するセルへ入力を反映する。 */
  function editAnswer(applicationCaseId: string, itemId: string, value: string) {
    onChange(/** 入力されたセルに対応する回答だけを更新する。 */ (current) => ({
      ...current, answers: updateComparisonAnswer(current.answers, applicationCaseId, itemId, value),
    }))
  }

  return (
    <section className="application-comparison" aria-label="応募案件の比較と編集">
      <div className="actions">
        <Button type="button" variant="outlined" disabled={busy}
          onClick={/** 比較項目を末尾に追加する。 */ () => addItem()}>比較項目を追加</Button>
        <Button type="button" variant="contained" onClick={onSave} disabled={busy || !dirty}>応募先比較を保存</Button>
        {dirty && <span>未保存の変更があります</span>}
      </div>

      {cases.length < 2 && (
        <div className="application-comparison-guide">
          <p>{cases.length === 0
            ? '企業別書類を作成して保存すると、比較表に応募案件が表示されます。'
            : 'もう1件の企業別書類を作成して保存すると、応募案件を横に並べて比較できます。'}</p>
          <Button type="button" variant="outlined" onClick={onOpenHome} disabled={busy}>Homeへ</Button>
        </div>
      )}
      {files.some(/** 比較情報を取得できない書類があるか確認する。 */ (file) => !file.caseDetails) && (
        <p>読み込めない書類があります。Homeの「書類の管理・保存」で保存済みの書類を確認してください。</p>
      )}
      {data.items.length === 0 && <p>「比較項目を追加」から、比べたい項目を登録できます。</p>}

      {(cases.length > 0 || data.items.length > 0) && (
        <div className="application-comparison-table-wrap workspace-scroll" role="region" aria-label="応募先比較表" tabIndex={0}>
          <table className="application-comparison-table" aria-label="比較項目と応募案件の回答">
            <thead>
              <tr>
                <th scope="col">比較項目</th>
                {cases.map(/** 企業名と職種を表示し、同じ組み合わせの案件はファイル名で区別する。 */ (entry) => {
                  const needsFileName = cases.some(/** 同じ企業名と職種を持つ別の応募案件を探す。 */ (other) =>
                    other !== entry && other.companyName.trim() === entry.companyName.trim() && other.jobTitle.trim() === entry.jobTitle.trim())
                  return (
                    <th key={entry.applicationCaseId} scope="col">
                      <strong>{entry.companyName.trim() || '企業名未入力'}</strong>
                      <span>{entry.jobTitle.trim() || '職種未入力'}</span>
                      {needsFileName && <small>{entry.fileName}</small>}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {cases.length > 0 && (
                <tr className="application-comparison-stage">
                  <th scope="row">選考段階</th>
                  {cases.map(/** 各案件に現在の選考段階を表示する。 */ ({ applicationCaseId }) => {
                    const savedStage = stages?.get(applicationCaseId)
                    const draftStage = pendingStage?.applicationCaseId === applicationCaseId ? pendingStage.stage : undefined
                    return (
                      <td key={applicationCaseId}>
                        <Chip size="small" variant="outlined" label={getStageLabel(draftStage ?? savedStage)} />
                        {draftStage && savedStage !== undefined && draftStage !== savedStage && <small>未保存</small>}
                      </td>
                    )
                  })}
                </tr>
              )}
              {data.items.map(/** 比較項目を編集・移動・削除する欄と、各案件の回答欄を表示する。 */ (item, index) => {
                const itemLabel = item.name.trim() || `比較項目 ${index + 1}`
                return (
                  <tr key={item.id}>
                    <th scope="row" className="application-comparison-item-cell">
                      <div className="application-comparison-item">
                        <div className="application-comparison-item-actions">
                          <RowMoveButtons
                            rowLabel={itemLabel}
                            index={index}
                            total={data.items.length}
                            disabled={busy}
                            onMove={/** 操作した行を指定方向へ移動する。 */ (direction) => moveItem(index, direction)}
                          />
                        </div>
                        <TextField
                          size="small"
                          fullWidth
                          multiline
                          autoFocus={newItemId === item.id}
                          disabled={busy}
                          value={item.name}
                          placeholder="項目名"
                          slotProps={{
                            htmlInput: { 'aria-label': `比較項目 ${index + 1}の名前` },
                            input: { sx: { px: 1 } },
                          }}
                          onChange={/** 項目名の入力を同じ行のIDで更新する。 */ (event) => renameItem(item.id, event.target.value)}
                        />
                        <div className="application-comparison-item-actions">
                          <IconButton
                            className="row-action-button"
                            type="button"
                            aria-label={`${itemLabel}を削除`}
                            title="削除"
                            disabled={busy}
                            sx={{ fontSize: '1.25rem', lineHeight: 1 }}
                            onClick={/** 操作した行と対応する回答の削除を依頼する。 */ () => removeItem(item.id, itemLabel)}
                          >
                            <span aria-hidden="true">×</span>
                          </IconButton>
                          <RowActionButton
                            action="add"
                            rowLabel={`${itemLabel}の下`}
                            disabled={busy}
                            onClick={/** 操作した行の直下に比較項目を挿入する。 */ () => addItem(index + 1)}
                          />
                        </div>
                      </div>
                    </th>
                    {cases.map(/** 各セルの回答を、応募案件IDと比較項目IDの組で表示する。 */ (entry) => (
                      <td key={entry.applicationCaseId}>
                        <TextField
                          size="small"
                          fullWidth
                          multiline
                          minRows={1}
                          disabled={busy}
                          placeholder="未確認"
                          value={answers.get(comparisonAnswerKey(entry.applicationCaseId, item.id)) ?? ''}
                          slotProps={{ htmlInput: {
                            'aria-label': `${itemLabel}の回答：${entry.companyName || '企業名未入力'} ／ ${entry.jobTitle || '職種未入力'} ／ ${entry.fileName}`,
                          } }}
                          onChange={/** 入力をこの案件と比較項目の回答として反映する。 */ (event) =>
                            editAnswer(entry.applicationCaseId, item.id, event.target.value)}
                        />
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
