/**
 * @file 書類の選択欄に編集対象と未保存状態を表示し、対象に応じた操作を提供する。
 */
import { useId } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import type { DocumentFileItem } from '../../utils/workspaceStorage'

type DocumentManagementPanelProps = {
  busy: boolean
  dirty: boolean
  hasDirectory: boolean
  targetLabel: string
  jobTitle: string
  editingTargetValue: string
  documentFiles: readonly DocumentFileItem[]
  onSave: () => void
  onDuplicate: () => void
  onCreateFromProfile: () => void
  onOverwriteOther: () => void
  onSelectFile: (fileName: string) => void
  onDelete: () => void
  onRefresh: () => void
}

/** 共通プロフィール、未保存の書類、保存済みの書類に応じて表示や操作を切り替える。 */
export function DocumentManagementPanel({
  busy,
  dirty,
  hasDirectory,
  targetLabel,
  jobTitle,
  editingTargetValue,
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
  const editingCommon = editingTargetValue === 'profile.json'
  const editingDraft = editingTargetValue === 'draft'
  const selectedLabel = editingCommon || editingDraft ? targetLabel : `${targetLabel} ／ ${jobTitle || '職種未入力'}`
  const disabled = busy || !hasDirectory
  const hasCurrentFileInList = documentFiles.some(
    /** 一覧に未反映の編集中ファイルには表示用の選択肢を補う。 */ (item) => item.fileName === editingTargetValue,
  )

  return (
    <fieldset disabled={busy}>
      <legend>書類の管理・保存</legend>

      <div className="actions">
        {editingCommon ? (
          <Button type="button" variant="contained" disabled={disabled} onClick={onCreateFromProfile}>
            別企業用書類を新規作成
          </Button>
        ) : (
          <>
            <Button type="button" variant="contained" disabled={disabled} onClick={onSave}>
              編集中の書類を保存
            </Button>
            <Button type="button" variant="contained" disabled={busy} onClick={onDuplicate}>
              別企業用に複製
            </Button>
            <Button type="button" variant="contained" disabled={disabled} onClick={onOverwriteOther}>
              別ファイルを上書き保存
            </Button>
          </>
        )}
      </div>

      <FormControl fullWidth size="small" disabled={disabled} sx={{ mt: 2, mb: 2 }}>
        <InputLabel id={labelId} shrink>対象の書類</InputLabel>
        <Select
          id={selectId}
          labelId={labelId}
          label="対象の書類"
          notched
          value={editingTargetValue}
          renderValue={/** 選択値の右端、開閉アイコンの手前に未保存バッジを表示する。 */ () => (
            <Box component="span" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{selectedLabel}</Box>
              {(dirty || editingDraft) && (
                <Chip component="span" label="未保存" size="small" sx={{ flexShrink: 0, height: 20, bgcolor: 'grey.200', color: 'grey.800' }} />
              )}
            </Box>
          )}
          onChange={/** 選んだ書類への切り替えを依頼する。 */ (event) => onSelectFile(event.target.value)}
        >
          <MenuItem value="profile.json">共通プロフィール</MenuItem>
          {!editingCommon && !hasCurrentFileInList && (
            <MenuItem value={editingTargetValue}>{editingDraft ? `${selectedLabel}（未保存）` : selectedLabel}</MenuItem>
          )}

          {documentFiles.map((item) => (
            <MenuItem key={item.fileName} value={item.fileName}>
              {item.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      <div className="actions">
        {!editingCommon && !editingDraft && (
          <Button type="button" variant="contained" disabled={disabled} onClick={onDelete}>
            選択中の書類を削除する
          </Button>
        )}

        <Button
          type="button"
          variant="contained"
          disabled={disabled}
          onClick={onRefresh}
        >
          一覧を更新
        </Button>
      </div>
    </fieldset>
  )
}
