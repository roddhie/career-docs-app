import type { Dispatch, SetStateAction } from 'react'
import type { CareerEntry, ProjectEntry } from '../../types/documents'
import { CheckboxField } from '../molecules/CheckboxField'

type Props = {
  careers: CareerEntry[]
  selected: ProjectEntry[]
  onChange: Dispatch<SetStateAction<ProjectEntry[]>>
}

export function ProfileProjectSelection({ careers, selected, onChange }: Props) {
  return careers.map((career, careerIndex) => career.projects.length > 0 && (
    <fieldset key={careerIndex}>
      <legend>{career.companyName.trim() || `会社名未入力（職歴 ${careerIndex + 1}）`}</legend>
      {career.projects.map((project, projectIndex) => (
        <CheckboxField
          key={projectIndex}
          label={project.name.trim() || `名称未入力（プロジェクト ${projectIndex + 1}）`}
          checked={selected.includes(project)}
          onChange={(checked) => onChange((current) => checked
            ? [...current, project]
            : current.filter((item) => item !== project))}
        />
      ))}
    </fieldset>
  ))
}
