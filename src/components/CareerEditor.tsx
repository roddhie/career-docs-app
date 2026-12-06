import Button from '@mui/material/Button'
import type { ReactNode } from 'react'
import SkillsTable from './SkillsTable'
import { defaultCareerSectionOrder } from '../data/documentLayout'
import { CheckboxField } from './molecules/CheckboxField'
import { DocumentMultilineField } from './molecules/DocumentMultilineField'
import { LabeledTextField } from './molecules/LabeledTextField'
import type {
  ApplicationDocument,
  CareerEntry,
  CareerHistoryContent,
  CareerSectionId,
  SkillColumnWidths,
  ProjectEntry,
  SkillEntry,
} from '../types/documents'
import './CareerEditor.css'

type Props = {
  application: ApplicationDocument
  disabled: boolean
  onImport: (request: CareerImportRequest) => void
  onChange: (
    update: (current: ApplicationDocument) => ApplicationDocument,
  ) => void
}

export type CareerImportRequest =
  | { kind: 'career'; onImport: (careers: CareerEntry[]) => void }
  | { kind: 'project'; targetLabel: string; onImport: (projects: ProjectEntry[]) => void }

type RowActionsProps = {
  index: number
  total: number
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
  addLabel: string
  onAdd: () => void
  onImport?: () => void
}

function AddFromProfileButton({ onClick }: { onClick: () => void }) {
  return <Button type="button" variant="contained" onClick={onClick}>共通プロフィールから追加</Button>
}

function RowActions({
  index,
  total,
  onMove,
  onRemove,
  addLabel,
  onAdd,
  onImport,
}: RowActionsProps) {
  return (
    <div className="actions">
      <Button
        type="button"
        variant="contained"
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        上へ
      </Button>
      <Button
        type="button"
        variant="contained"
        disabled={index === total - 1}
        onClick={() => onMove(1)}
      >
        下へ
      </Button>
      <Button type="button" variant="contained" onClick={onRemove}>
        削除
      </Button>
      <Button type="button" variant="contained" onClick={onAdd}>
        {addLabel}
      </Button>
      {onImport && <AddFromProfileButton onClick={onImport} />}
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

function insertAfter<T extends { id: string }>(items: T[], additions: T[], afterId?: string): T[] {
  if (afterId === undefined) return [...items, ...additions]

  const index = items.findIndex(({ id }) => id === afterId)
  if (index === -1) return items

  return [...items.slice(0, index + 1), ...additions, ...items.slice(index + 1)]
}

function copyProject(project: ProjectEntry): ProjectEntry {
  return { ...project, id: crypto.randomUUID() }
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

type CareerEntriesEditorProps = {
  careers: CareerEntry[]
  disabled: boolean
  onImport?: (request: CareerImportRequest) => void
  onChange: (
    update: (current: CareerEntry[]) => CareerEntry[],
    removed?: { careerId: string } | { projectId: string },
  ) => void
}

export function CareerEntriesEditor({ careers, disabled, onChange, onImport }: CareerEntriesEditorProps) {
  function updateCareer(
    careerId: string,
    update: (current: CareerEntry) => CareerEntry,
  ) {
    onChange((current) => current.map((career) =>
      career.id === careerId ? update(career) : career,
    ))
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

  function addCareer(afterId?: string) {
    const career = createCareer()
    onChange((current) => insertAfter(current, [career], afterId))
  }

  function addProject(careerId: string, afterId?: string) {
    const project = createProject()
    updateCareer(careerId, (current) => ({
      ...current,
      projects: insertAfter(current.projects, [project], afterId),
    }))
  }

  function importCareers(afterId?: string) {
    onImport?.({
      kind: 'career',
      onImport: (entries) => {
        const copies = entries.map((career) => ({
          ...career,
          id: crypto.randomUUID(),
          projects: career.projects.map(copyProject),
        }))
        onChange((current) => insertAfter(current, copies, afterId))
      },
    })
  }

  function importProjects(career: CareerEntry, index: number, afterId?: string) {
    onImport?.({
      kind: 'project',
      targetLabel: career.companyName.trim() || `職歴 ${index + 1}`,
      onImport: (projects) => {
        const copies = projects.map(copyProject)
        updateCareer(career.id, (current) => ({
          ...current,
          projects: insertAfter(current.projects, copies, afterId),
        }))
      },
    })
  }

  function removeCareer(careerId: string) {
    if (!window.confirm('この職歴と、職歴に含まれるすべてのプロジェクトを削除しますか？')) return

    onChange((current) => current.filter((career) => career.id !== careerId), { careerId })
  }

  function removeProject(careerId: string, projectId: string) {
    if (!window.confirm('このプロジェクトを削除しますか？')) return

    onChange((current) => current.map((career) => (
      career.id === careerId
        ? { ...career, projects: career.projects.filter((project) => project.id !== projectId) }
        : career
    )), { projectId })
  }

  return (
    <section className="entry-editor">
      <h3>職歴・プロジェクト</h3>

      {careers.map((career, careerIndex) => (
        <fieldset key={career.id} className="entry-row career-record">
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

            <DocumentMultilineField
              className="career-field-wide"
              label="会社の事業内容"
              value={career.businessDescription}
              onChange={(businessDescription) =>
                patchCareer(career.id, {
                  businessDescription,
                })
              }
            />
          </div>

          {career.projects.map((project, projectIndex) => (
            <fieldset key={project.id} className="entry-row career-project-editor">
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

                <DocumentMultilineField
                  className="career-field-wide"
                  label="プロジェクトの概要"
                  value={project.overview}
                  onChange={(overview) =>
                    updateProject(career.id, project.id, { overview })
                  }
                />

                <div className="career-field-row career-project-details">
                  <DocumentMultilineField
                    label="担当した役割"
                    value={project.role}
                    onChange={(role) =>
                      updateProject(career.id, project.id, { role })
                    }
                  />

                  <DocumentMultilineField
                    label="プロジェクト規模（例：5名）"
                    value={project.teamSize}
                    onChange={(teamSize) =>
                      updateProject(career.id, project.id, { teamSize })
                    }
                  />
                </div>

                {projectFields.map(({ key, label }) => (
                  <DocumentMultilineField
                    className="career-field-wide"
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
                addLabel="この職歴にプロジェクトを追加"
                onAdd={() => addProject(career.id, project.id)}
                onImport={onImport && (() => importProjects(career, careerIndex, project.id))}
              />
            </fieldset>
          ))}

          {career.projects.length === 0 && (
            <div className="actions">
              <Button type="button" variant="contained" onClick={() => addProject(career.id)}>
                この職歴にプロジェクトを追加
              </Button>
              {onImport && <AddFromProfileButton onClick={() => importProjects(career, careerIndex)} />}
            </div>
          )}

          <hr />

          <RowActions
            index={careerIndex}
            total={careers.length}
            onMove={(direction) =>
              onChange((current) => moveItem(current, careerIndex, direction))
            }
            onRemove={() => removeCareer(career.id)}
            addLabel="職歴を追加"
            onAdd={() => addCareer(career.id)}
            onImport={onImport && (() => importCareers(career.id))}
          />
        </fieldset>
      ))}

      {careers.length === 0 && (
        <div className="actions">
          <Button type="button" variant="contained" onClick={() => addCareer()}>職歴を追加</Button>
          {onImport && <AddFromProfileButton onClick={() => importCareers()} />}
        </div>
      )}
    </section>
  )
}

type CareerContentEditorProps = {
  content: CareerHistoryContent
  disabled: boolean
  order?: readonly CareerSectionId[]
  columnWidths?: SkillColumnWidths
  onImport?: Props['onImport']
  onChange: (update: (current: CareerHistoryContent) => CareerHistoryContent) => void
  onCareersChange: CareerEntriesEditorProps['onChange']
}

const profileSectionOrder = defaultCareerSectionOrder.filter((section) => section !== 'selfPromotion')

export function CareerContentEditor({
  content, disabled, order = profileSectionOrder, columnWidths, onImport, onChange: updateContent, onCareersChange,
}: CareerContentEditorProps) {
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

  function addSkill(afterId?: string) {
    const skill = createSkill()
    updateContent((current) => ({
      ...current,
      skills: insertAfter(current.skills, [skill], afterId),
    }))
  }

  const sections: Record<CareerSectionId, ReactNode> = {
    summary: (
      <DocumentMultilineField
        label="職務要約"
        value={content.summary}
        onChange={(summary) => updateContent((current) => ({ ...current, summary }))}
      />
    ),
    skills: (
      <>
        <h3>技術・スキル</h3>
        <div className="skills-editor" role="region" aria-label="技術・スキルの編集表">
          <SkillsTable
            skills={content.skills}
            columnWidths={columnWidths}
            editing={{
              onChange: updateSkill,
              onMove: (skillId, direction) =>
                updateContent((current) => ({
                  ...current,
                  skills: moveItem(current.skills, current.skills.findIndex((skill) => skill.id === skillId), direction),
                })),
              onRemove: removeSkill,
              onAdd: addSkill,
            }}
          />
        </div>
      </>
    ),
    careers: (
      <CareerEntriesEditor careers={content.careers} disabled={disabled} onChange={onCareersChange} onImport={onImport} />
    ),
    selfPromotion: (
      <DocumentMultilineField
        label="自己PR"
        value={content.selfPromotion}
        onChange={(selfPromotion) => updateContent((current) => ({ ...current, selfPromotion }))}
      />
    ),
  }

  return (
    <fieldset className="document-editor career-editor" disabled={disabled}>
      <legend>職務経歴書の編集</legend>
      {order.map((section) => (
        <section className="career-editor-section" key={section} data-career-section={section}>
          {sections[section]}
        </section>
      ))}
    </fieldset>
  )
}

export function CareerEditor({ application, disabled, onChange, onImport }: Props) {
  const updateCareers: CareerEntriesEditorProps['onChange'] = (update, removed) => {
    onChange((current) => {
      const careers = current.careerHistory.careers
      let layout = current.layout

      if (removed) {
        const projectIds = new Set(
          'projectId' in removed
            ? [removed.projectId]
            : careers.find((career) => career.id === removed.careerId)?.projects.map(({ id }) => id),
        )
        layout = {
          ...layout,
          pageBreakBeforeCareerIds: 'careerId' in removed
            ? layout.pageBreakBeforeCareerIds.filter((id) => id !== removed.careerId)
            : layout.pageBreakBeforeCareerIds,
          pageBreakBeforeProjectIds: layout.pageBreakBeforeProjectIds.filter((id) => !projectIds.has(id)),
        }
      }

      return {
        ...current,
        careerHistory: { ...current.careerHistory, careers: update(careers) },
        layout,
      }
    })
  }

  return (
    <CareerContentEditor
      key={application.id}
      content={application.careerHistory}
      disabled={disabled}
      order={application.layout.careerSectionOrder ?? defaultCareerSectionOrder}
      columnWidths={application.layout.skillColumnWidths}
      onImport={onImport}
      onChange={(update) => onChange((current) => ({ ...current, careerHistory: update(current.careerHistory) }))}
      onCareersChange={updateCareers}
    />
  )
}
