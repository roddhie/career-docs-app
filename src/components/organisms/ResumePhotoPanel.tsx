import Button from '@mui/material/Button'

type ResumePhotoPanelProps = {
  hasDirectory: boolean
  hasPhotoPath: boolean
  photoUrl: string | null
  photoLoading: boolean
  photoError: string | null
  busy: boolean
  common: boolean
  onSelectPhoto: (file: File) => void
  onRemovePhoto: () => void
}

export function ResumePhotoPanel({
  hasDirectory,
  hasPhotoPath,
  photoUrl,
  photoLoading,
  photoError,
  busy,
  common,
  onSelectPhoto,
  onRemovePhoto,
}: ResumePhotoPanelProps) {
  return (
    <fieldset className="editor-panel" disabled={busy}>
      <legend>顔写真</legend>

      <p>
        JPEG・PNG形式、5MB以下の画像を選択してください。
        写真は選択中の保存フォルダへコピーされます。
      </p>

      <label>
        写真を選択
        <input
          type="file"
          accept="image/jpeg,image/png"
          disabled={busy || !hasDirectory}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]

            // 同じファイルを再選択できるようにします。
            event.currentTarget.value = ''

            if (file) {
              onSelectPhoto(file)
            }
          }}
        />
      </label>

      {!hasDirectory && <p>先にデータ保存フォルダを選択してください。</p>}

      {photoLoading && <p role="status">写真を読み込んでいます…</p>}

      {photoError && <p role="alert">{photoError}</p>}

      {photoUrl && (
        <div>
          <img
            src={photoUrl}
            alt="選択した証明写真"
            style={{
              display: 'block',
              width: '120px',
              height: '160px',
              objectFit: 'contain',
              margin: '12px 0',
            }}
          />
        </div>
      )}

      <Button
        type="button"
        variant="contained"
        disabled={busy || !hasPhotoPath}
        onClick={onRemovePhoto}
      >
        {common ? '共通プロフィールの写真を解除' : 'この書類の写真を解除'}
      </Button>

      <p>
        選択・解除後は「{common ? '共通プロフィールを保存' : '編集中の書類を保存'}」を押してください。
        解除しても、他の書類で使用できるよう画像ファイルは残します。
      </p>
    </fieldset>
  )
}
