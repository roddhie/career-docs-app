/** @file 書類のコピー元と上書き先を表示し、別ファイルへの上書き保存を確認する。 */
import { useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import type { DocumentFileItem } from '../../utils/workspaceStorage'

type Props = {
  sourceName: string
  sourceFileName: string | null
  destinations: readonly DocumentFileItem[]
  commonDirty: boolean
  onClose: () => void
  onOverwrite: (fileName: string) => void
}

/** 上書きされる内容をコピー元と保存先に応じて説明し、保存先を選べるようにする。 */
export function OverwriteDocumentDialog({ sourceName, sourceFileName, destinations, commonDirty, onClose, onOverwrite }: Props) {
  const [fileName, setFileName] = useState('')
  const copiesProfile = sourceFileName === 'profile.json'
  const overwritesProfile = fileName === 'profile.json'

  return (
    <Dialog open fullWidth onClose={onClose} aria-labelledby="overwrite-document-title">
      <DialogTitle id="overwrite-document-title">別ファイルを上書き保存</DialogTitle>
      <DialogContent>
        {destinations.length === 0 ? (
          <p>上書きできる別ファイルがありません。</p>
        ) : (
          <>
            <p>コピー元：{sourceName || '企業名未入力'}（{sourceFileName ?? '未保存の書類'}）</p>
            <FormControl fullWidth size="small">
              <InputLabel id="overwrite-document-target">上書き先</InputLabel>
              <Select
                id="overwrite-document-file"
                labelId="overwrite-document-target"
                label="上書き先"
                value={fileName}
                onChange={(event) => setFileName(event.target.value)}
              >
                {destinations.map((item) => (
                  <MenuItem key={item.fileName} value={item.fileName}>{item.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            {fileName && (
              <p>
                {overwritesProfile
                  ? '共通プロフィールの基本情報、職務要約、技術・スキル、職歴・プロジェクトとレイアウトを置き換えます。'
                  : copiesProfile
                    ? '保存先の企業名、応募職種、志望動機などを保持し、基本情報、職務要約、技術・スキル、職歴・プロジェクトとレイアウトを置き換えます。'
                    : '保存先の企業名を保持し、書類の入力内容とレイアウトを置き換えます。'}
                {overwritesProfile && commonDirty && '編集中の共通プロフィールの未保存の変更は画面に残ります。'}
              </p>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button type="button" autoFocus onClick={onClose}>キャンセル</Button>
        <Button type="button" variant="contained" color="error" disabled={!fileName} onClick={() => onOverwrite(fileName)}>
          上書き保存
        </Button>
      </DialogActions>
    </Dialog>
  )
}
