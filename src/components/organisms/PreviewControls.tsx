import Button from '@mui/material/Button'
import type { DocumentCheckResult } from '../../utils/checkDocument'

export type PreviewType = 'career' | 'resume'

type PreviewControlsProps = {
  previewType: PreviewType
  companyName: string
  documentCheck: DocumentCheckResult
  photoIssue: string | null
  busy: boolean
  dirty: boolean
  canPrint: boolean
  onPreviewTypeChange: (type: PreviewType) => void
  onPrint: () => void
}

export function PreviewControls({
  previewType,
  companyName,
  documentCheck,
  photoIssue,
  busy,
  dirty,
  canPrint,
  onPreviewTypeChange,
  onPrint,
}: PreviewControlsProps) {
  return (
    <fieldset className="editor-panel" disabled={busy}>
      <legend>プレビュー・印刷</legend>

      {photoIssue && <p role="alert">{photoIssue}</p>}

      <p>
        印刷対象：
        {previewType === 'resume' ? '履歴書' : '職務経歴書'}
        {' ／ '}
        {companyName || '企業名未入力'}
      </p>

      {documentCheck.errors.length > 0 && (
        <div className="document-check document-check-error">
          <h3>印刷前に修正してください</h3>
          <ul>
            {documentCheck.errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      {documentCheck.warnings.length > 0 && (
        <div className="document-check document-check-warning">
          <h3>未入力の確認事項</h3>
          <p>
            意図した空欄であれば、そのまま印刷できます。
          </p>
          <ul>
            {documentCheck.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {documentCheck.errors.length === 0 &&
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

      <div className="actions">
        <Button
          type="button"
          variant={previewType === 'career' ? 'contained' : 'outlined'}
          disabled={busy}
          onClick={() => onPreviewTypeChange('career')}
          aria-pressed={previewType === 'career'}
        >
          職務経歴書を表示
        </Button>

        <Button
          type="button"
          variant={previewType === 'resume' ? 'contained' : 'outlined'}
          disabled={busy}
          onClick={() => onPreviewTypeChange('resume')}
          aria-pressed={previewType === 'resume'}
        >
          履歴書を表示
        </Button>

        <Button
          type="button"
          variant="contained"
          disabled={!canPrint}
          onClick={onPrint}
        >
          表示中の書類を印刷・PDF保存
        </Button>
      </div>
    </fieldset>
  )
}
