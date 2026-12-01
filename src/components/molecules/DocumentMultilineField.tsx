import InputBase from '@mui/material/InputBase'
import { useId } from 'react'
import './DocumentMultilineField.css'

type DocumentMultilineFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  className?: string
  hideLabel?: boolean
}

export function DocumentMultilineField({
  label,
  value,
  onChange,
  className,
  hideLabel = false,
}: DocumentMultilineFieldProps) {
  const id = useId()
  return (
    <div className={className ? `document-multiline-field ${className}` : 'document-multiline-field'}>
      {!hideLabel && <label htmlFor={id}>{label}</label>}
      <InputBase
        id={id}
        className="document-multiline-input"
        fullWidth
        multiline
        inputComponent="textarea"
        rows={1}
        value={value}
        slotProps={{ input: { 'aria-label': hideLabel ? label : undefined } }}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
