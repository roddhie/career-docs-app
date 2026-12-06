import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'

type Props = {
  targetLabel: string
  canSave: boolean
  onCancel: () => void
  onDiscard: () => void
  onSave: () => void
}

export function UnsavedChangesDialog({ targetLabel, canSave, onCancel, onDiscard, onSave }: Props) {
  return (
    <Dialog open onClose={onCancel} aria-labelledby="unsaved-changes-title" aria-describedby="unsaved-changes-description">
      <DialogTitle id="unsaved-changes-title">切り替える前に変更を保存しますか？</DialogTitle>
      <DialogContent>
        <p id="unsaved-changes-description">「{targetLabel}」に未保存の変更があります。</p>
        {!canSave && <p>保存するには、キャンセルして作業フォルダに接続してください。</p>}
      </DialogContent>
      <DialogActions>
        <Button type="button" autoFocus onClick={onCancel}>キャンセル</Button>
        <Button type="button" onClick={onDiscard}>保存せずに切り替え</Button>
        <Button type="button" variant="contained" disabled={!canSave} onClick={onSave}>保存して切り替え</Button>
      </DialogActions>
    </Dialog>
  )
}
