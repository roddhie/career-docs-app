/** @file Home画面にフォルダ接続、書類管理、編集への入口を配置する。 */
import type { ReactNode } from 'react'
import Button from '@mui/material/Button'
import type { WorkspaceConnection } from '../../utils/workspaceStorage'
import { WorkspaceFolderStatus } from './WorkspaceFolderStatus'

type Props = {
  connection: WorkspaceConnection
  pickerSupported: boolean
  busy: boolean
  children: ReactNode
  onEditProfile: () => void
  onCreate: () => void
  onOpen: () => void
  onSelectFolder: () => void
  onReconnect: () => void
}

/** フォルダ接続欄の下に書類管理を表示し、編集画面を開く操作も提供する。 */
export function WorkspaceHome({
  connection, pickerSupported, busy, children, onEditProfile, onCreate, onOpen, onSelectFolder, onReconnect,
}: Props) {
  return (
    <div className="workspace-home">
      <p className="workspace-intro">職歴や資格を共通プロフィールに登録し、応募先に合わせた履歴書・職務経歴書を作成してPDFに保存できます。</p>
      <div className="workspace-folder-summary">
        <WorkspaceFolderStatus connection={connection} />
        <div className="actions">
          <Button type="button" variant="outlined" onClick={onSelectFolder} disabled={busy || !pickerSupported}>
            フォルダを選択する
          </Button>
          {connection.status === 'permission' && (
            <Button type="button" variant="contained" onClick={onReconnect} disabled={busy}>
              前回のフォルダに再接続
            </Button>
          )}
        </div>
      </div>
      {!pickerSupported && <p role="alert">フォルダ選択に対応したChromeでローカルURLを開いてください。</p>}
      {connection.status === 'connected' && connection.rememberFailed && (
        <p role="alert">ブラウザへの記憶に失敗したため、次回は保存先を確認してください。</p>
      )}
      {children}
      <div className="workspace-home-actions">
        <section>
          <p>基本情報、資格、職歴、技術・スキルを登録します。</p>
          <Button type="button" variant="contained" onClick={onEditProfile} disabled={busy}>共通プロフィールを編集</Button>
        </section>
        <section>
          <p>共通プロフィールから掲載する案件を選び、応募先の書類を作ります。</p>
          <Button type="button" variant="contained" onClick={onCreate} disabled={busy}>企業別書類を新規作成</Button>
        </section>
        <section>
          <p>作業フォルダから企業別書類を選び、編集を再開します。</p>
          <Button type="button" variant="outlined" onClick={onOpen} disabled={busy}>保存済み書類を開く</Button>
        </section>
      </div>
    </div>
  )
}
