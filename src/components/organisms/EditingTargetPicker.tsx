import { useId } from 'react'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import type { DocumentFileItem } from '../../utils/workspaceStorage'

type Props = {
  value: string
  label: string
  files: readonly DocumentFileItem[]
  disabled: boolean
  onChange: (value: string) => void
}

export function EditingTargetPicker({ value, label, files, disabled, onChange }: Props) {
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
        renderValue={() => label}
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
