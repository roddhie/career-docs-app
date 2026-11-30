import IconButton from '@mui/material/IconButton'
import './RowActionButton.css'

const actions = {
  up: { title: '上へ移動', label: 'を上へ移動', path: 'M12 19V5m-6 6 6-6 6 6' },
  down: { title: '下へ移動', label: 'を下へ移動', path: 'M12 5v14m-6-6 6 6 6-6' },
  add: { title: '行を追加', label: 'に行を追加', path: 'M5 12h14m-7-7v14' },
  duplicate: { title: '行を複製', label: 'を複製', path: 'M9 9h12v12H9zM5 15H3V3h12v2' },
  delete: { title: '削除', label: 'を削除', path: 'M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7' },
} as const

export default function RowActionButton({ action, rowLabel, disabled, onClick }: {
  action: keyof typeof actions
  rowLabel: string
  disabled?: boolean
  onClick: () => void
}) {
  const { title, label, path } = actions[action]

  return (
    <IconButton
      className="row-action-button"
      type="button"
      aria-label={`${rowLabel}${label}`}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
    </IconButton>
  )
}
