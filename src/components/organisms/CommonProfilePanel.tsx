import Button from '@mui/material/Button'

type CommonProfilePanelProps = {
  hasDirectory: boolean
  busy: boolean
  onSave: () => void
  onCreate: () => void
}

export function CommonProfilePanel({
  hasDirectory,
  busy,
  onSave,
  onCreate,
}: CommonProfilePanelProps) {
  return (
    <fieldset className="editor-panel" disabled={busy}>
      <legend>共通プロフィール</legend>

      <p>
        氏名・住所・連絡先・学歴・職歴・資格などを、
        次の応募先にも使えるプロフィールとして保存できます。
        学歴・職歴・資格は「履歴書」タブで編集してください。
      </p>

      <div className="actions">
        <Button
          type="button"
          variant="contained"
          disabled={busy || !hasDirectory}
          onClick={onSave}
        >
          現在のプロフィールを共通用に保存
        </Button>

        <Button
          type="button"
          variant="contained"
          disabled={busy || !hasDirectory}
          onClick={onCreate}
        >
          共通プロフィールから新規作成
        </Button>
      </div>

      <p>
        共通プロフィールの保存先は、選択中のフォルダ内の
        profile.jsonです。既存の企業別書類は自動変更されません。
      </p>
    </fieldset>
  )
}
