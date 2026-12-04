import type { WorkspaceConnection } from '../../utils/workspaceStorage'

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
        ? `前回の保存先「${connection.name}」にアクセスできません。別のフォルダを選択してください。`
        : '前回の保存先を復元できませんでした。フォルダを選択してください。'
  }
}

export function WorkspaceFolderStatus({ connection }: { connection: WorkspaceConnection }) {
  return <p role="status">{connectionMessage(connection)}</p>
}
