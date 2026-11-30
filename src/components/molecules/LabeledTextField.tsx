import TextField from '@mui/material/TextField'
import { useId } from 'react'

type LabeledTextFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  className?: string
}

export function LabeledTextField({
  label,
  value,
  onChange,
  disabled,
  className,
}: LabeledTextFieldProps) {
  const id = useId()

  return (
    <TextField
      id={id}
      className={className}
      label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      type="text"
      variant="standard"
      size="small"
      fullWidth
      slotProps={{ inputLabel: { shrink: true } }}
    />
  )
}
