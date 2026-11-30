import SkillsTable from './SkillsTable'
import { CheckboxField } from './molecules/CheckboxField'
import { LabeledTextField } from './molecules/LabeledTextField'
import type {
  ApplicationDocument,
  CareerEntry,
  CareerHistoryContent,
  ProjectEntry,
  SkillEntry,
} from '../types/documents'
import './CareerEditor.css'

type Props = {
  application: ApplicationDocument
  disabled: boolean
  onChange: (
    update: (current: ApplicationDocument) => ApplicationDocument,
  ) => void
}

type MultilineFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
}

function MultilineField({
  label,
  value,
  onChange,
}: MultilineFieldProps) {
  return (
    <label className="career-field-wide document-text-label">
      {label}
      <textarea
        className="document-text-input"
        rows={4}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

type RowActionsProps = {
  index: number
  total: number
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}

function RowActions({
  index,
  total,
  onMove,
  onRemove,
}: RowActionsProps) {
  return (
    <div className="actions">
      <button
        type="button"
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        上へ
      </button>
      <button
        type="button"
        disabled={index === total - 1}
        onClick={() => onMove(1)}
      >
        下へ
      </button>
      <button type="button" onClick={onRemove}>
        削除
      </button>
    </div>
  )
}

function moveItem<T>(
  items: T[],
  index: number,
  direction: -1 | 1,
): T[] {
  const targetIndex = index + direction

  if (
    index < 0 ||
    index >= items.length ||
    targetIndex < 0 ||
    targetIndex >= items.length
  ) {
    return items
  }

  const reordered = [...items]
  const [item] = reordered.splice(index, 1)
  reordered.splice(targetIndex, 0, item)

  return reordered
}

function createSkill(): SkillEntry {
  return {
    id: crypto.randomUUID(),
    category: '',
    technology: '',
    experience: '',
    description: '',
  }
}

function createProject(): ProjectEntry {
  return {
    id: crypto.randomUUID(),
    name: '',
    startDate: '',
    endDate: '',
    ongoing: false,
    overview: '',
    responsibilities: '',
    achievements: '',
    developmentEnvironment: '',
    technologies: '',
    role: '',
    teamSize: '',
  }
}

function createCareer(): CareerEntry {
  return {
    id: crypto.randomUUID(),
    companyName: '',
    startDate: '',
    endDate: '',
    ongoing: false,
    employmentType: '',
    businessDescription: '',
    projects: [],
  }
}

const projectFields = [
  { key: 'responsibilities', label: '担当業務' },
  { key: 'achievements', label: '成果・工夫' },
  { key: 'developmentEnvironment', label: '開発環境' },
  { key: 'technologies', label: '使用技術' },
] as const

export function CareerEditor({
  application,
  disabled,
  onChange,
}: Props) {
  const content = application.careerHistory

  function updateContent(
    update: (
      current: CareerHistoryContent,
    ) => CareerHistoryContent,
  ) {
    onChange((current) => ({
      ...current,
      careerHistory: update(current.careerHistory),
    }))
  }

  function updateSkill(
    skillId: string,
    patch: Partial<SkillEntry>,
  ) {
    updateContent((current) => ({
      ...current,
      skills: current.skills.map((skill) =>
        skill.id === skillId ? { ...skill, ...patch } : skill,
      ),
    }))
  }

  function updateCareer(
    careerId: string,
    update: (current: CareerEntry) => CareerEntry,
  ) {
    updateContent((current) => ({
      ...current,
      careers: current.careers.map((career) =>
        career.id === careerId ? update(career) : career,
      ),
    }))
  }

  function patchCareer(
    careerId: string,
    patch: Partial<CareerEntry>,
  ) {
    updateCareer(careerId, (current) => ({
      ...current,
      ...patch,
    }))
  }

  function updateProject(
    careerId: string,
    projectId: string,
    patch: Partial<ProjectEntry>,
  ) {
    updateCareer(careerId, (current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === projectId
          ? { ...project, ...patch }
          : project,
      ),
    }))
  }

  function removeSkill(skillId: string) {
    if (!window.confirm('この技術・スキルを削除しますか？')) {
      return
    }

    updateContent((current) => ({
      ...current,
      skills: current.skills.filter(
        (skill) => skill.id !== skillId,
      ),
    }))
  }

  function removeCareer(careerId: string) {
    if (
      !window.confirm(
        'この職歴と、職歴に含まれるすべてのプロジェクトを削除しますか？',
      )
    ) {
      return
    }

    onChange((current) => {
      const removedCareer = current.careerHistory.careers.find(
        (career) => career.id === careerId,
      )
      const projectIds = new Set(
        removedCareer?.projects.map((project) => project.id) ?? [],
      )

      return {
        ...current,
        careerHistory: {
          ...current.careerHistory,
          careers: current.careerHistory.careers.filter(
            (career) => career.id !== careerId,
          ),
        },
        layout: {
          ...current.layout,
          pageBreakBeforeCareerIds:
            current.layout.pageBreakBeforeCareerIds.filter(
              (id) => id !== careerId,
            ),
          pageBreakBeforeProjectIds:
            current.layout.pageBreakBeforeProjectIds.filter(
              (id) => !projectIds.has(id),
            ),
        },
      }
    })
  }

  function removeProject(
    careerId: string,
    projectId: string,
  ) {
    if (!window.confirm('このプロジェクトを削除しますか？')) {
      return
    }

    onChange((current) => ({
      ...current,
      careerHistory: {
        ...current.careerHistory,
        careers: current.careerHistory.careers.map((career) =>
          career.id === careerId
            ? {
                ...career,
                projects: career.projects.filter(
                  (project) => project.id !== projectId,
                ),
              }
            : career,
        ),
      },
      layout: {
        ...current.layout,
        pageBreakBeforeProjectIds:
          current.layout.pageBreakBeforeProjectIds.filter(
            (id) => id !== projectId,
          ),
      },
    }))
  }

  return (
    <fieldset className="document-editor career-editor" disabled={disabled}>
      <legend>職務経歴書の編集</legend>

      <MultilineField
        label="職務要約"
        value={content.summary}
        onChange={(summary) =>
          updateContent((current) => ({
            ...current,
            summary,
          }))
        }
      />

      <section className="entry-editor">
        <h3>技術・スキル</h3>

        <p>
          見出しの境界をドラッグすると、プレビューとPDFの列幅も変わります。
          狭い画面では表を横にスクロールできます。
        </p>
        <div className="skills-editor-scroll" role="region" aria-label="技術・スキルの編集表" tabIndex={0}>
          <SkillsTable
            key={application.id}
            skills={content.skills}
            columnWidths={application.layout.skillColumnWidths}
            editing={{
              onColumnWidthsChange: (skillColumnWidths) =>
                onChange((current) => ({
                  ...current,
                  layout: { ...current.layout, skillColumnWidths },
                })),
              onChange: updateSkill,
              onMove: (skillId, direction) =>
                updateContent((current) => ({
                  ...current,
                  skills: moveItem(
                    current.skills,
                    current.skills.findIndex((skill) => skill.id === skillId),
                    direction,
                  ),
                })),
              onRemove: removeSkill,
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            const skill = createSkill()

            updateContent((current) => ({
              ...current,
              skills: [...current.skills, skill],
            }))
          }}
        >
          技術・スキルを追加
        </button>
      </section>

      <section className="entry-editor">
        <h3>職歴・プロジェクト</h3>

        {content.careers.map((career, careerIndex) => (
          <fieldset key={career.id} className="entry-row">
            <legend>職歴 {careerIndex + 1}</legend>

            <div className="career-form-grid">
              <div className="career-field-row career-company-fields" role="group" aria-label="会社名と雇用形態">
                <div className="career-field-cell career-company-name-cell">
                  <LabeledTextField
                    label="会社名"
                    value={career.companyName}
                    disabled={disabled}
                    onChange={(companyName) =>
                      patchCareer(career.id, { companyName })
                    }
                  />
                </div>

                <div className="career-field-cell career-employment-type-cell">
                  <LabeledTextField
                    label="雇用形態"
                    value={career.employmentType}
                    disabled={disabled}
                    onChange={(employmentType) =>
                      patchCareer(career.id, { employmentType })
                    }
                  />
                </div>
              </div>

              <div className="career-field-row career-period-fields" role="group" aria-label="在籍期間">
                <div className="career-field-cell">
                  <LabeledTextField
                    label="入社年月"
                    type="month"
                    value={career.startDate}
                    disabled={disabled}
                    onChange={(startDate) =>
                      patchCareer(career.id, { startDate })
                    }
                  />
                </div>

                <div className="career-field-cell">
                  <LabeledTextField
                    label="退社年月"
                    type="month"
                    value={career.endDate}
                    disabled={disabled || career.ongoing}
                    onChange={(endDate) =>
                      patchCareer(career.id, { endDate })
                    }
                  />
                </div>

                <CheckboxField
                  className="career-period-check"
                  label="現在も在籍している"
                  checked={career.ongoing}
                  disabled={disabled}
                  onChange={(ongoing) => patchCareer(career.id, { ongoing })}
                />
              </div>

              <MultilineField
                label="会社の事業内容"
                value={career.businessDescription}
                onChange={(businessDescription) =>
                  patchCareer(career.id, {
                    businessDescription,
                  })
                }
              />
            </div>

            <h4>この職歴のプロジェクト</h4>

            {career.projects.map((project, projectIndex) => (
              <fieldset key={project.id} className="entry-row">
                <legend>
                  プロジェクト {projectIndex + 1}
                </legend>

                <div className="career-form-grid">
                  <div className="career-field-cell career-field-wide">
                    <LabeledTextField
                      label="プロジェクト名"
                      value={project.name}
                      disabled={disabled}
                      onChange={(name) =>
                        updateProject(career.id, project.id, { name })
                      }
                    />
                  </div>

                  <div className="career-field-row career-project-period" role="group" aria-label="プロジェクト期間">
                    <div className="career-field-cell">
                      <LabeledTextField
                        label="開始年月"
                        type="month"
                        value={project.startDate}
                        disabled={disabled}
                        onChange={(startDate) =>
                          updateProject(career.id, project.id, { startDate })
                        }
                      />
                    </div>

                    <div className="career-field-cell">
                      <LabeledTextField
                        label="終了年月"
                        type="month"
                        value={project.endDate}
                        disabled={disabled || project.ongoing}
                        onChange={(endDate) =>
                          updateProject(career.id, project.id, { endDate })
                        }
                      />
                    </div>

                    <CheckboxField
                      className="career-period-check"
                      label="現在も参画している"
                      checked={project.ongoing}
                      disabled={disabled}
                      onChange={(ongoing) =>
                        updateProject(career.id, project.id, { ongoing })
                      }
                    />
                  </div>

                  <MultilineField
                    label="プロジェクトの概要"
                    value={project.overview}
                    onChange={(overview) =>
                      updateProject(career.id, project.id, { overview })
                    }
                  />

                  <div className="career-field-row career-project-details">
                    <MultilineField
                      label="担当した役割"
                      value={project.role}
                      onChange={(role) =>
                        updateProject(career.id, project.id, { role })
                      }
                    />

                    <MultilineField
                      label="プロジェクト規模（例：5名）"
                      value={project.teamSize}
                      onChange={(teamSize) =>
                        updateProject(career.id, project.id, { teamSize })
                      }
                    />
                  </div>

                  {projectFields.map(({ key, label }) => (
                    <MultilineField
                      key={key}
                      label={label}
                      value={project[key] ?? ''}
                      onChange={(value) =>
                        updateProject(career.id, project.id, {
                          [key]: value,
                        })
                      }
                    />
                  ))}
                </div>

                <RowActions
                  index={projectIndex}
                  total={career.projects.length}
                  onMove={(direction) =>
                    updateCareer(career.id, (current) => ({
                      ...current,
                      projects: moveItem(
                        current.projects,
                        projectIndex,
                        direction,
                      ),
                    }))
                  }
                  onRemove={() =>
                    removeProject(career.id, project.id)
                  }
                />
              </fieldset>
            ))}

            <button
              type="button"
              onClick={() => {
                const project = createProject()

                updateCareer(career.id, (current) => ({
                  ...current,
                  projects: [...current.projects, project],
                }))
              }}
            >
              この職歴にプロジェクトを追加
            </button>

            <hr />

            <RowActions
              index={careerIndex}
              total={content.careers.length}
              onMove={(direction) =>
                updateContent((current) => ({
                  ...current,
                  careers: moveItem(
                    current.careers,
                    careerIndex,
                    direction,
                  ),
                }))
              }
              onRemove={() => removeCareer(career.id)}
            />
          </fieldset>
        ))}

        <button
          type="button"
          onClick={() => {
            const career = createCareer()

            updateContent((current) => ({
              ...current,
              careers: [...current.careers, career],
            }))
          }}
        >
          職歴を追加
        </button>
      </section>

      <MultilineField
        label="自己PR"
        value={content.selfPromotion}
        onChange={(selfPromotion) =>
          updateContent((current) => ({
            ...current,
            selfPromotion,
          }))
        }
      />
    </fieldset>
  )
}
