import { useId, type ReactNode } from 'react'
import Button from '@mui/material/Button'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import type { DocumentFileItem, WorkspaceConnection } from '../../utils/workspaceStorage'
import { WorkspaceFolderStatus } from './WorkspaceFolderStatus'

type DocumentManagementPanelProps = {
  busy: boolean
  dirty: boolean
  connection: WorkspaceConnection
  pickerSupported: boolean
  editingCommon: boolean
  commonProfileControls: ReactNode
  companyName: string
  currentFileName: string | null
  selectedFileName: string
  documentFiles: readonly DocumentFileItem[]
  onSave: () => void
  onDuplicate: () => void
  onEditingTargetChange: (common: boolean) => void
  onSelectDirectory: () => void
  onReconnect: () => void
  onSelectFile: (fileName: string) => void
  onLoad: () => void
  onDelete: () => void
  onRefresh: () => void
}

export function DocumentManagementPanel({
  busy,
  dirty,
  connection,
  pickerSupported,
  editingCommon,
  commonProfileControls,
  companyName,
  currentFileName,
  selectedFileName,
  documentFiles,
  onSave,
  onDuplicate,
  onEditingTargetChange,
  onSelectDirectory,
  onReconnect,
  onSelectFile,
  onLoad,
  onDelete,
  onRefresh,
}: DocumentManagementPanelProps) {
  const hasDirectory = connection.status === 'connected'
  const selectId = useId()
  const labelId = `${selectId}-label`
  const selectionPlaceholder = !hasDirectory
    ? '保存フォルダへの接続が必要です'
    : documentFiles.length === 0
      ? '保存済みの書類はありません'
      : '書類を選択してください'

  return (
    <fieldset disabled={busy}>
      <legend>書類の管理・保存</legend>

      <div className="actions">
        {!editingCommon && (
          <>
            <Button
              type="button"
              variant="contained"
              disabled={busy || !hasDirectory}
              onClick={onSave}
            >
              編集中の書類を保存
            </Button>

            <Button type="button" variant="contained" disabled={busy} onClick={onDuplicate}>
              別企業用に複製
            </Button>
          </>
        )}
        <Button
          type="button"
          variant={editingCommon ? 'contained' : 'outlined'}
          aria-pressed={editingCommon}
          onClick={() => onEditingTargetChange(true)}
        >
          共有プロフィール
        </Button>
        <Button
          type="button"
          variant={editingCommon ? 'outlined' : 'contained'}
          aria-pressed={!editingCommon}
          onClick={() => onEditingTargetChange(false)}
        >
          企業別書類
        </Button>
        <Button
          type="button"
          variant="contained"
          title="保存先のフォルダを選択"
          disabled={busy || !pickerSupported}
          onClick={onSelectDirectory}
        >
          保存ファイルを選択
        </Button>
        {connection.status === 'permission' && (
          <Button type="button" variant="contained" disabled={busy} onClick={onReconnect}>
            前回のフォルダに再接続
          </Button>
        )}
      </div>

      <div className="document-management-context">
        <p>編集中：{editingCommon ? '共通プロフィール' : companyName || '企業名未入力'}</p>
        <WorkspaceFolderStatus connection={connection} />
      </div>
      {connection.status === 'connected' && connection.rememberFailed && (
        <p role="alert">保存フォルダは利用できます。ブラウザへの記憶に失敗したため、次回は保存先を確認してください。</p>
      )}

      {editingCommon ? commonProfileControls : (
        <>
          <p>
            保存ファイル：{currentFileName ?? '未保存の新しい書類'}
          </p>
          <p>
            {dirty
              ? '未保存の変更があります'
              : '保存済みデータと一致しています'}
          </p>

          <FormControl fullWidth size="small" disabled={busy || !hasDirectory || documentFiles.length === 0} sx={{ mb: 2 }}>
            <InputLabel id={labelId} shrink>読み込む書類</InputLabel>
            <Select
              id={selectId}
              labelId={labelId}
              label="読み込む書類"
              displayEmpty
              notched
              value={selectedFileName}
              onChange={(event) => onSelectFile(event.target.value)}
            >
              <MenuItem value="">{selectionPlaceholder}</MenuItem>

              {documentFiles.map((item) => (
                <MenuItem key={item.fileName} value={item.fileName}>
                  {item.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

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
        </>
      )}
    </fieldset>
  )
}
