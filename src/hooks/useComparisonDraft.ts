/**
 * @file 作業フォルダの比較データを読み込み、画面を離れても保持する入力状態と保存操作を提供する。
 */
import { useEffect, useState } from 'react'
import type { ApplicationComparison } from '../data/applicationComparison'
import { readApplicationComparison, writeApplicationComparison } from '../utils/comparisonStorage'

type ComparisonDraft =
  | { status: 'pending' }
  | { status: 'ready'; data: ApplicationComparison; dirty: boolean }
  | { status: 'error'; error: unknown }

/** 比較画面を開いたときにデータを取得し、明示的にリセットするまで編集状態を保持する。 */
export function useComparisonDraft(directory: FileSystemDirectoryHandle | null, open: boolean) {
  const [draft, setDraft] = useState<ComparisonDraft>({ status: 'pending' })

  useEffect(/** 初回の表示や再読込時に比較データを取得し、古い読込結果の反映を防ぐ。 */ () => {
    if (!open || !directory || draft.status !== 'pending') return
    let active = true
    void readApplicationComparison(directory).then(
      /** 読み込んだデータを未編集の初期状態にする。 */
      (data) => { if (active) setDraft({ status: 'ready', data, dirty: false }) },
      /** 読込失敗を表示状態に保持し、既存の比較ファイルを上書きさせない。 */
      (error: unknown) => { if (active) setDraft({ status: 'error', error }) },
    )
    return /** 画面やフォルダが切り替わった後の読込結果を無効にする。 */ () => { active = false }
  }, [directory, open, draft.status])

  /** 比較項目または回答の変更を適用し、保存が必要な状態にする。 */
  function edit(update: (current: ApplicationComparison) => ApplicationComparison) {
    setDraft(/** 読込済みの比較データだけを更新する。 */ (current) =>
      current.status === 'ready' ? { ...current, data: update(current.data), dirty: true } : current)
  }

  /** 現在の入力を作業フォルダに保存し、保存した入力の未保存表示を解除する。 */
  async function save() {
    if (!directory || draft.status !== 'ready' || !draft.dirty) return false
    await writeApplicationComparison(directory, draft.data)
    setDraft(/** 保存中に状態が変わっていれば、その変更を保持する。 */ (current) =>
      current === draft ? { ...draft, dirty: false } : current)
    return true
  }

  /** フォルダ切り替えや読込失敗後の再試行に備え、未読込の状態に戻す。 */
  function reset() {
    setDraft({ status: 'pending' })
  }

  return { draft, edit, save, reset, dirty: draft.status === 'ready' && draft.dirty }
}
