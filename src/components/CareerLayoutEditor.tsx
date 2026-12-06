import Button from '@mui/material/Button'
import type {
  ApplicationDocument,
  CareerSectionId,
  DocumentLayout,
} from '../types/documents'
import { defaultCareerSectionOrder } from '../data/documentLayout'
import { RESUME_HISTORY_INPUT_ROWS } from '../utils/resumeLayout'
import { CheckboxField } from './molecules/CheckboxField'
import SkillsTable from './SkillsTable'
import './CareerLayoutEditor.css'

type Props = {
  application: ApplicationDocument
  disabled: boolean
  onChange: (
    update: (current: ApplicationDocument) => ApplicationDocument,
  ) => void
}

const sectionLabels: Record<CareerSectionId, string> = {
  summary: '職務要約',
  skills: '技術・スキル',
  careers: '職歴・プロジェクト',
  selfPromotion: '自己PR',
}

function toggleItem<T>(
  items: T[],
  item: T,
  checked: boolean,
): T[] {
  if (checked) {
    return items.includes(item) ? items : [...items, item]
  }

  return items.filter((value) => value !== item)
}

export function CareerLayoutEditor({
  application,
  disabled,
  onChange,
}: Props) {
  const { layout, careerHistory, profile, resume } = application
  const sectionOrder = layout.careerSectionOrder ?? defaultCareerSectionOrder
  const blankLineEnabled = layout.blankLineBetweenEducationAndEmployment ?? resume.blankLineBetweenEducationAndEmployment ?? false
  const historyFull = profile.education.length + profile.employment.length >= RESUME_HISTORY_INPUT_ROWS

  function updateLayout(
    update: (current: DocumentLayout) => DocumentLayout,
  ) {
    onChange((current) => ({
      ...current,
      layout: update(current.layout),
    }))
  }

  function moveSection(index: number, direction: -1 | 1) {
    updateLayout((current) => {
      const order = [...(current.careerSectionOrder ?? defaultCareerSectionOrder)]
      const target = index + direction

      if (target < 0 || target >= order.length) {
        return current
      }

      const [section] = order.splice(index, 1)
      order.splice(target, 0, section)

      return {
        ...current,
        careerSectionOrder: order,
      }
    })
  }

  return (
    <fieldset disabled={disabled}>
      <legend>帳票のレイアウト</legend>

      <h2>履歴書</h2>
      <CheckboxField
        label="学歴と職歴の間を1行空ける"
        checked={blankLineEnabled}
        disabled={disabled || (!blankLineEnabled && historyFull)}
        onChange={(checked) => updateLayout((current) => ({ ...current, blankLineBetweenEducationAndEmployment: checked }))}
      />

      <h2>職務経歴書</h2>
      <h3>技術・スキル表の列幅</h3>
      <p>見出しの境界をドラッグするか、フォーカスして左右キーで調整します。</p>
      <div className="layout-skill-columns">
        <SkillsTable
          skills={[]}
          columnWidths={layout.skillColumnWidths}
          onColumnWidthsChange={(skillColumnWidths) => updateLayout((current) => ({ ...current, skillColumnWidths }))}
        />
      </div>

      <h3>セクションの順序と改ページ</h3>
      <p>
        項目の順序と、印刷時に新しいページから始める位置を指定します。
        改ページの結果は印刷プレビューで確認してください。
      </p>

      {sectionOrder.map((sectionId, index) => (
        <fieldset key={sectionId} className="entry-row">
          <legend>{sectionLabels[sectionId]}</legend>

          <div className="career-layout-section-controls">
            <div className="actions">
              <Button
                type="button"
                variant="contained"
                disabled={index === 0}
                onClick={() => moveSection(index, -1)}
              >
                上へ
              </Button>

              <Button
                type="button"
                variant="contained"
                disabled={index === sectionOrder.length - 1}
                onClick={() => moveSection(index, 1)}
              >
                下へ
              </Button>
            </div>

            <CheckboxField
              label="この項目を新しいページから始める"
              checked={layout.pageBreakBeforeSectionIds.includes(sectionId)}
              disabled={disabled}
              onChange={(checked) =>
                updateLayout((current) => ({
                  ...current,
                  pageBreakBeforeSectionIds: toggleItem(
                    current.pageBreakBeforeSectionIds,
                    sectionId,
                    checked,
                  ),
                }))
              }
            />
          </div>
        </fieldset>
      ))}

      <h3>職歴・プロジェクトの改ページ</h3>

      {careerHistory.careers.map((career, careerIndex) => (
        <fieldset key={career.id} className="entry-row">
          <legend>
            {career.companyName || `職歴 ${careerIndex + 1}`}
          </legend>

          <CheckboxField
            label="この職歴を新しいページから始める"
            checked={layout.pageBreakBeforeCareerIds.includes(career.id)}
            disabled={disabled}
            onChange={(checked) =>
              updateLayout((current) => ({
                ...current,
                pageBreakBeforeCareerIds: toggleItem(
                  current.pageBreakBeforeCareerIds,
                  career.id,
                  checked,
                ),
              }))
            }
          />

          {career.projects.map((project, projectIndex) => (
            <CheckboxField
              key={project.id}
              label={`「${project.name || `プロジェクト ${projectIndex + 1}`}」を新しいページから始める`}
              checked={layout.pageBreakBeforeProjectIds.includes(project.id)}
              disabled={disabled}
              onChange={(checked) =>
                updateLayout((current) => ({
                  ...current,
                  pageBreakBeforeProjectIds: toggleItem(
                    current.pageBreakBeforeProjectIds,
                    project.id,
                    checked,
                  ),
                }))
              }
            />
          ))}
        </fieldset>
      ))}
    </fieldset>
  )
}
