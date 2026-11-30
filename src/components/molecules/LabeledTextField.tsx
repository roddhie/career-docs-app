import TextField from '@mui/material/TextField'
import { useId } from 'react'

export type LabeledTextFieldType = 'text' | 'tel' | 'email' | 'date' | 'month'

type LabeledTextFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  type?: LabeledTextFieldType
  disabled?: boolean
  className?: string
}

export function LabeledTextField({
  label,
  value,
  onChange,
  type = 'text',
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
      type={type}
      variant="standard"
      size="small"
      fullWidth
      slotProps={{ inputLabel: { shrink: true } }}
    />
  )
}
