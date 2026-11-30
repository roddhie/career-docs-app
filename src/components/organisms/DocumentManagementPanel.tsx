import Button from '@mui/material/Button'

export type DocumentFileItem = {
  fileName: string
  label: string
}

type DocumentManagementPanelProps = {
  supported: boolean
  busy: boolean
  dirty: boolean
  directoryName: string | null
  companyName: string
  currentFileName: string | null
  selectedFileName: string
  documentFiles: readonly DocumentFileItem[]
  onSelectDirectory: () => void
  onSave: () => void
  onDuplicate: () => void
  onSelectFile: (fileName: string) => void
  onLoad: () => void
  onDelete: () => void
  onRefresh: () => void
}

export function DocumentManagementPanel({
  supported,
  busy,
  dirty,
  directoryName,
  companyName,
  currentFileName,
  selectedFileName,
  documentFiles,
  onSelectDirectory,
  onSave,
  onDuplicate,
  onSelectFile,
  onLoad,
  onDelete,
  onRefresh,
}: DocumentManagementPanelProps) {
  const hasDirectory = directoryName !== null

  return (
    <fieldset disabled={busy}>
      <legend>書類の管理・保存</legend>

      <div className="actions">
        <Button
          type="button"
          variant="contained"
          disabled={busy || !supported}
          onClick={onSelectDirectory}
        >
          保存フォルダを選択
        </Button>

        <Button
          type="button"
          variant="contained"
          disabled={busy || !hasDirectory}
          onClick={onSave}
        >
          編集中の書類を保存
        </Button>

        <Button
          type="button"
          variant="contained"
          disabled={busy}
          onClick={onDuplicate}
        >
          別企業用に複製
        </Button>
      </div>

      <p>保存先：{directoryName ?? '未選択'}</p>
      <p>
        編集中：{companyName || '企業名未入力'}
      </p>
      <p>
        保存ファイル：{currentFileName ?? '未保存の新しい書類'}
      </p>
      <p>
        {dirty
          ? '未保存の変更があります'
          : '保存済みデータと一致しています'}
      </p>

      <label>
        読み込む書類
        <select
          value={selectedFileName}
          disabled={!hasDirectory}
          onChange={(event) => onSelectFile(event.target.value)}
          style={{
            display: 'block',
            width: '100%',
            padding: '10px',
            margin: '8px 0 16px',
            font: 'inherit',
          }}
        >
          <option value="">書類を選択してください</option>

          {documentFiles.map((item) => (
            <option key={item.fileName} value={item.fileName}>
              {item.label}
            </option>
          ))}
        </select>
      </label>

      <div className="actions">
        <Button
          type="button"
          variant="contained"
          disabled={busy || !hasDirectory || !selectedFileName}
          onClick={onLoad}
        >
          選択した書類を読み込む
        </Button>

        <Button
          type="button"
          variant="contained"
          disabled={busy || !hasDirectory || !selectedFileName}
          onClick={onDelete}
        >
          選択中の書類を削除する
        </Button>

        <Button
          type="button"
          variant="contained"
          disabled={busy || !hasDirectory}
          onClick={onRefresh}
        >
          一覧を更新
        </Button>
      </div>

      <p>
        一覧で選択しただけでは、編集中の書類は切り替わりません。
        「選択した書類を読み込む」を押してください。
      </p>
    </fieldset>
  )
}
