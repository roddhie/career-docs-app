import Button from '@mui/material/Button'
import type { WorkspaceConnection } from '../../utils/workspaceStorage'

type Props = {
  connection: WorkspaceConnection
  supported: boolean
  busy: boolean
  onSelect: () => void
  onReconnect: () => void
}

function connectionMessage(connection: WorkspaceConnection) {
  switch (connection.status) {
    case 'restoring':
      return '前回の保存フォルダを確認しています…'
    case 'empty':
      return '保存先：未選択'
    case 'connected':
      return `保存先：${connection.directory.name}（接続済み）`
    case 'permission':
      return connection.denied
        ? `「${connection.directory.name}」へのアクセスが許可されませんでした。再接続するか、別のフォルダを選択してください。`
        : `前回の保存先「${connection.directory.name}」にアクセスするには、再接続してください。`
    case 'unavailable':
      return connection.name
        ? `前回の保存先「${connection.name}」にアクセスできません。保存フォルダを選択してください。`
        : '前回の保存先を復元できませんでした。保存フォルダを選択してください。'
  }
}

export function WorkspaceFolderControls({ connection, supported, busy, onSelect, onReconnect }: Props) {
  return (
    <>
      <div className="actions">
        <Button type="button" variant="contained" disabled={busy || !supported} onClick={onSelect}>
          保存フォルダを選択
        </Button>
        {connection.status === 'permission' && (
          <Button type="button" variant="contained" disabled={busy} onClick={onReconnect}>
            前回のフォルダに再接続
          </Button>
        )}
      </div>
      <p role="status">{connectionMessage(connection)}</p>
      {connection.status === 'connected' && connection.rememberFailed && (
        <p role="alert">保存フォルダは利用できます。ブラウザへの記憶に失敗したため、次回は保存先を確認してください。</p>
      )}
    </>
  )
}
