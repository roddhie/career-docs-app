import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'

const severityLabels = {
  error: 'エラー',
  warning: '警告',
  info: '情報',
} as const

type Props = {
  severity: keyof typeof severityLabels
  messages: string | readonly string[]
  guidance?: string
}

export function DocumentNotice({ severity, messages, guidance }: Props) {
  const items = typeof messages === 'string' ? [messages] : messages
  if (items.length === 0) return null

  return (
    <Alert
      severity={severity}
      role={severity === 'error' ? 'alert' : 'status'}
      sx={{ my: 2, displayPrint: 'none', overflowWrap: 'anywhere' }}
    >
      <AlertTitle>{severityLabels[severity]}</AlertTitle>
      {guidance && <p style={{ margin: '0 0 8px' }}>{guidance}</p>}
      {items.length === 1 ? items[0] : (
        <ul style={{ margin: 0, paddingInlineStart: 24 }}>
          {items.map((message, index) => <li key={`${index}-${message}`}>{message}</li>)}
        </ul>
      )}
    </Alert>
  )
}
