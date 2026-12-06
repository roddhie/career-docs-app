/**
 * @file 書類管理の画面を構成し、編集中の書類への操作と一覧で選んだ項目への操作を表示する。
 */
import { useId } from 'react'
import Button from '@mui/material/Button'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import type { DocumentFileItem } from '../../utils/workspaceStorage'

type DocumentManagementPanelProps = {
  busy: boolean
  dirty: boolean
  hasApplication: boolean
  hasDirectory: boolean
  companyName: string
  currentFileName: string | null
  selectedFileName: string
  documentFiles: readonly DocumentFileItem[]
  onSave: () => void
  onDuplicate: () => void
  onCreateFromProfile: () => void
  onOverwriteOther: () => void
  onSelectFile: (fileName: string) => void
  onDelete: () => void
  onRefresh: () => void
}

/** 保存・複製・上書き・削除を受け付け、共通プロフィール選択時は新規作成に切り替える。 */
export function DocumentManagementPanel({
  busy,
  dirty,
  hasApplication,
  hasDirectory,
  companyName,
  currentFileName,
  selectedFileName,
  documentFiles,
  onSave,
  onDuplicate,
  onCreateFromProfile,
  onOverwriteOther,
  onSelectFile,
  onDelete,
  onRefresh,
}: DocumentManagementPanelProps) {
  const selectId = useId()
  const labelId = `${selectId}-label`
  const profileSelected = selectedFileName === 'profile.json'
  const showActions = hasApplication || profileSelected
  const selectionPlaceholder = !hasDirectory
    ? '保存フォルダへの接続が必要です'
    : '書類を選択してください'

  return (
    <fieldset disabled={busy}>
      <legend>書類の管理・保存</legend>

      {hasApplication && (
        <>
          <p>編集中：{companyName || '企業名未入力'}</p>
          <p>保存ファイル：{currentFileName ?? '未保存の新しい書類'}</p>
          {dirty && <p>未保存の変更があります</p>}
        </>
      )}

      {showActions && (
        <div className="actions">
          {hasApplication && (
            <Button type="button" variant="contained" disabled={busy || !hasDirectory} onClick={onSave}>
              編集中の書類を保存
            </Button>
          )}
          <Button
            type="button"
            variant="contained"
            disabled={busy || (profileSelected && !hasDirectory)}
            onClick={profileSelected ? onCreateFromProfile : onDuplicate}
          >
            {profileSelected ? '別企業用書類を新規作成' : '別企業用に複製'}
          </Button>
          {hasApplication && (
            <Button type="button" variant="contained" disabled={busy || !hasDirectory} onClick={onOverwriteOther}>
              別ファイルを上書き保存
            </Button>
          )}
        </div>
      )}

      <FormControl fullWidth size="small" disabled={busy || !hasDirectory} sx={{ mt: showActions ? 2 : 0, mb: 2 }}>
        <InputLabel id={labelId} shrink>対象の書類</InputLabel>
        <Select
          id={selectId}
          labelId={labelId}
          label="対象の書類"
          displayEmpty
          notched
          value={selectedFileName}
          onChange={(event) => onSelectFile(event.target.value)}
        >
          <MenuItem value="">{selectionPlaceholder}</MenuItem>
          <MenuItem value="profile.json">共通プロフィール</MenuItem>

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
          disabled={busy || !hasDirectory || !selectedFileName || profileSelected}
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
    </fieldset>
  )
}
