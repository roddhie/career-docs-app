/** @file 編集画面で書類の切り替えと未保存状態の表示を行う選択欄を提供する。 */
import { useId } from 'react'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import type { DocumentFileItem } from '../../utils/workspaceStorage'
import { EditingTargetValue } from '../molecules/EditingTargetValue'

type Props = {
  value: string
  label: string
  files: readonly DocumentFileItem[]
  disabled: boolean
  dirty: boolean
  onChange: (value: string) => void
}

/** 編集画面の選択欄に編集中の対象と未保存バッジを表示する。 */
export function EditingTargetPicker({ value, label, files, disabled, dirty, onChange }: Props) {
  const id = useId()
  const labelId = `${id}-label`

  return (
    <FormControl className="workspace-target-picker" size="small" disabled={disabled}>
      <InputLabel id={labelId}>編集中の書類</InputLabel>
      <Select
        id={id}
        labelId={labelId}
        label="編集中の書類"
        value={value}
        renderValue={/** 選択欄に現在の書類名と未保存状態を表示する。 */ () => <EditingTargetValue label={label} dirty={dirty} />}
        onChange={(event) => onChange(event.target.value)}
      >
        <MenuItem value="profile.json">共通プロフィール</MenuItem>
        {value !== 'profile.json' && !files.some((item) => item.fileName === value) && (
          <MenuItem value={value}>{label}</MenuItem>
        )}
        {files.map((item) => (
          <MenuItem key={item.fileName} value={item.fileName}>{item.label}</MenuItem>
        ))}
      </Select>
    </FormControl>
  )
}
