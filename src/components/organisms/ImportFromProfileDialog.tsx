import { useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import type { CareerEntry, ProjectEntry } from '../../types/documents'
import { CheckboxField } from '../molecules/CheckboxField'
import { ProfileProjectSelection } from './ProfileProjectSelection'

type Props = {
  careers: CareerEntry[]
  onClose: () => void
} & (
  | { kind: 'career'; onImport: (careers: CareerEntry[]) => void }
  | { kind: 'project'; targetLabel: string; onImport: (projects: ProjectEntry[]) => void }
)

export function ImportFromProfileDialog(props: Props) {
  const { careers, onClose, kind } = props
  const [selectedCareers, setSelectedCareers] = useState<CareerEntry[]>([])
  const [selectedProjects, setSelectedProjects] = useState<ProjectEntry[]>([])
  const hasSelection = kind === 'career' ? selectedCareers.length > 0 : selectedProjects.length > 0

  function importSelection() {
    if (props.kind === 'career') {
      props.onImport(careers.filter((career) => selectedCareers.includes(career)))
    } else {
      props.onImport(careers.flatMap((career) =>
        career.projects.filter((project) => selectedProjects.includes(project)),
      ))
    }
    onClose()
  }

  return (
    <Dialog open fullWidth onClose={onClose} aria-labelledby="import-from-profile-title">
      <DialogTitle id="import-from-profile-title">
        共通プロフィールから{kind === 'career' ? '職歴' : 'プロジェクト'}を追加
      </DialogTitle>
      <DialogContent>
        {kind === 'career' ? (
          careers.length ? (
            <>
              <p>選んだ職歴を、配下のプロジェクトと一緒にコピーします。</p>
              {careers.map((career, index) => (
                <CheckboxField
                  key={index}
                  label={career.companyName.trim() || `会社名未入力（職歴 ${index + 1}）`}
                  checked={selectedCareers.includes(career)}
                  onChange={(checked) => setSelectedCareers((current) => checked
                    ? [...current, career]
                    : current.filter((item) => item !== career))}
                />
              ))}
            </>
          ) : <p>共通プロフィールに登録された職歴はありません。</p>
        ) : (
          careers.some((career) => career.projects.length > 0) ? (
            <>
              <p>追加先の職歴は「{props.targetLabel}」です。</p>
              <ProfileProjectSelection careers={careers} selected={selectedProjects} onChange={setSelectedProjects} />
            </>
          ) : <p>共通プロフィールに登録されたプロジェクトはありません。</p>
        )}
      </DialogContent>
      <DialogActions>
        <Button type="button" size="medium" onClick={onClose}>キャンセル</Button>
        <Button type="button" variant="contained" disabled={!hasSelection} onClick={importSelection}>追加</Button>
      </DialogActions>
    </Dialog>
  )
}
