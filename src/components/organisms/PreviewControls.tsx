import Button from '@mui/material/Button'
import type { DocumentCheckResult } from '../../utils/checkDocument'
import { DocumentNotice } from '../molecules/DocumentNotice'

export type PreviewType = 'career' | 'resume'

type PreviewControlsProps = {
  previewType: PreviewType
  targetLabel: string
  documentCheck: DocumentCheckResult
  photoIssue: { severity: 'info' | 'error'; message: string } | null
  busy: boolean
  dirty: boolean
  canPrint: boolean
  onPrint: () => void
}

export function PreviewControls({
  previewType,
  targetLabel,
  documentCheck,
  photoIssue,
  busy,
  dirty,
  canPrint,
  onPrint,
}: PreviewControlsProps) {
  return (
    <fieldset className="editor-panel" disabled={busy}>
      <legend>プレビュー・印刷</legend>

      <p>
        印刷対象：
        {previewType === 'resume' ? '履歴書' : '職務経歴書'}
        {' ／ '}
        {targetLabel}
      </p>

      {photoIssue && (
        <DocumentNotice
          severity={photoIssue.severity}
          messages={photoIssue.message}
          guidance={photoIssue.severity === 'error' ? '印刷前に「基本情報」で顔写真を確認してください。' : undefined}
        />
      )}

      <DocumentNotice
        severity="error"
        messages={documentCheck.errors}
        guidance="印刷前に修正してください。"
      />
      <DocumentNotice
        severity="warning"
        messages={documentCheck.warnings}
        guidance="意図した空欄で、ほかの印刷条件を満たしていれば、そのまま印刷できます。"
      />

      {!photoIssue && documentCheck.errors.length === 0 &&
        documentCheck.warnings.length === 0 && (
          <p>自動チェックの対象項目に問題は見つかりませんでした。</p>
        )}

      {dirty && (
        <p>
          未保存の変更があります。PDFには現在の画面の内容が反映されます。
          再編集できるよう、JSONも保存してください。
        </p>
      )}

      <p>
        印刷プレビューでA4・倍率100%を確認し、
        ヘッダーとフッターをオフにしてください。
        文字の欠け・重なり・空白ページを確認し、
        履歴書は2ページに収まっていることを確認してください。
      </p>

      <Button
        type="button"
        variant="contained"
        disabled={!canPrint}
        onClick={onPrint}
      >
        表示中の書類を印刷・PDF保存
      </Button>
    </fieldset>
  )
}
