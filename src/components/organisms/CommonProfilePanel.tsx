import Button from '@mui/material/Button'

type CommonProfilePanelProps = {
  hasDirectory: boolean
  busy: boolean
  dirty: boolean
  onLoad: () => void
  onSave: () => void
  onCreate: () => void
}

export function CommonProfilePanel({
  hasDirectory,
  busy,
  dirty,
  onLoad,
  onSave,
  onCreate,
}: CommonProfilePanelProps) {
  return (
    <fieldset className="editor-panel" disabled={busy}>
      <legend>共通プロフィールの管理</legend>
      <div className="actions">
        <Button type="button" variant="contained" disabled={!hasDirectory || busy} onClick={onLoad}>
          共通プロフィールを読み込む
        </Button>
        <Button type="button" variant="contained" disabled={!hasDirectory || busy} onClick={onSave}>
          共通プロフィールを保存
        </Button>
        <Button type="button" variant="contained" disabled={!hasDirectory || busy} onClick={onCreate}>
          共通プロフィールから新規作成
        </Button>
      </div>
      {dirty && <p>共通プロフィールに未保存の変更があります。</p>}
    </fieldset>
  )
}
