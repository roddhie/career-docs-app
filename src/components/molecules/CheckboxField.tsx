import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'

type CheckboxFieldProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
}

export function CheckboxField({
  label,
  checked,
  onChange,
  disabled,
  className,
}: CheckboxFieldProps) {
  return (
    <FormControlLabel
      className={className}
      label={label}
      disabled={disabled}
      sx={{ display: 'flex', m: '20px 0', gap: 1, minWidth: 0, overflowWrap: 'anywhere' }}
      control={
        <Checkbox
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          size="small"
          sx={{ p: 0.5 }}
        />
      }
    />
  )
}
