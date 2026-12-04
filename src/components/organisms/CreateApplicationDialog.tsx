import { useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import type { CareerEntry } from '../../types/documents'
import { CheckboxField } from '../molecules/CheckboxField'
import { LabeledTextField } from '../molecules/LabeledTextField'

type Props = {
  careers: CareerEntry[]
  onClose: () => void
  onCreate: (companyName: string, careers: CareerEntry[]) => void
}

export function CreateApplicationDialog({ careers, onClose, onCreate }: Props) {
  const [companyName, setCompanyName] = useState('')
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set())

  return (
    <Dialog open fullWidth onClose={onClose} aria-labelledby="create-application-title">
      <form onSubmit={(event) => {
        event.preventDefault()
        if (!companyName.trim()) return

        const includedCareers = careers.flatMap((career, careerIndex) => {
          const projects = career.projects.filter((_, projectIndex) =>
            selected.has(`${careerIndex}:${projectIndex}`),
          )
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
              {careers.map((career, careerIndex) => career.projects.length > 0 && (
                <fieldset key={careerIndex}>
                  <legend>{career.companyName.trim() || `会社名未入力（職歴 ${careerIndex + 1}）`}</legend>
                  {career.projects.map((project, projectIndex) => {
                    const key = `${careerIndex}:${projectIndex}`
                    return (
                      <CheckboxField
                        key={key}
                        label={project.name.trim() || `名称未入力（プロジェクト ${projectIndex + 1}）`}
                        checked={selected.has(key)}
                        onChange={(checked) => setSelected((current) => {
                          const next = new Set(current)
                          if (checked) next.add(key)
                          else next.delete(key)
                          return next
                        })}
                      />
                    )
                  })}
                </fieldset>
              ))}
            </>
          ) : <p>共通プロフィールに登録されたプロジェクトはありません。</p>}
        </DialogContent>
        <DialogActions>
          <Button type="button" onClick={onClose}>キャンセル</Button>
          <Button type="submit" variant="contained" disabled={!companyName.trim()}>書類を作成</Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
