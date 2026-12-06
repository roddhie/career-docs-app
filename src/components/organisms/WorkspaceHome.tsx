import Button from '@mui/material/Button'
import type { WorkspaceConnection } from '../../utils/workspaceStorage'
import { WorkspaceFolderStatus } from './WorkspaceFolderStatus'

type Props = {
  connection: WorkspaceConnection
  busy: boolean
  onEditProfile: () => void
  onCreate: () => void
  onOpen: () => void
  onFolderSettings: () => void
}

export function WorkspaceHome({ connection, busy, onEditProfile, onCreate, onOpen, onFolderSettings }: Props) {
  return (
    <div className="workspace-home">
      <p className="workspace-intro">職歴や資格を共通プロフィールに登録し、応募先に合わせた履歴書・職務経歴書を作成してPDFに保存できます。</p>
      <div className="workspace-folder-summary">
        <WorkspaceFolderStatus connection={connection} />
        <Button type="button" variant="outlined" onClick={onFolderSettings} disabled={busy}>フォルダ設定を開く</Button>
      </div>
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
