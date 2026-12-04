import { useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import type { CareerEntry, ProjectEntry } from '../../types/documents'
import { LabeledTextField } from '../molecules/LabeledTextField'
import { ProfileProjectSelection } from './ProfileProjectSelection'

type Props = {
  careers: CareerEntry[]
  onClose: () => void
  onCreate: (companyName: string, careers: CareerEntry[]) => void
}

export function CreateApplicationDialog({ careers, onClose, onCreate }: Props) {
  const [companyName, setCompanyName] = useState('')
  const [selected, setSelected] = useState<ProjectEntry[]>([])

  return (
    <Dialog open fullWidth onClose={onClose} aria-labelledby="create-application-title">
      <form onSubmit={(event) => {
        event.preventDefault()
        if (!companyName.trim()) return

        const includedCareers = careers.flatMap((career) => {
          const projects = career.projects.filter((project) => selected.includes(project))
          return projects.length ? [{ ...career, projects }] : []
        })
        onCreate(companyName.trim(), includedCareers)
      }}>
        <DialogTitle id="create-application-title">共通プロフィールから新規作成</DialogTitle>
        <DialogContent>
          <LabeledTextField label="応募先企業" value={companyName} onChange={setCompanyName} />
          <h3>職務経歴書に掲載するプロジェクト</h3>
          {careers.some((career) => career.projects.length > 0) ? (
            <>
              <p>選んだプロジェクトを所属会社の職歴ごと取り込みます。選択せずに作成することもできます。</p>
              <ProfileProjectSelection careers={careers} selected={selected} onChange={setSelected} />
            </>
          ) : <p>共通プロフィールに登録されたプロジェクトはありません。</p>}
        </DialogContent>
        <DialogActions>
          <Button type="button" size="medium" onClick={onClose}>キャンセル</Button>
          <Button type="submit" variant="contained" disabled={!companyName.trim()}>書類を作成</Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
