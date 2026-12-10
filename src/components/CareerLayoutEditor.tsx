/** @file 書類ごとの帳票レイアウトと列幅調整用サンプルを編集する画面を定義する。 */
import { useId } from 'react'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import ToggleButton from '@mui/material/ToggleButton'
import type {
  CareerEntry,
  CareerSectionId,
  DocumentLayout,
  SkillColumnSample,
} from '../types/documents'
import { getCareerHeaderPosition, getCareerSectionOrder, isCareerHeaderPosition } from '../data/documentLayout'
import { RESUME_HISTORY_INPUT_ROWS } from '../utils/resumeLayout'
import { CheckboxField } from './molecules/CheckboxField'
import { RowMoveButtons } from './molecules/RowMoveButtons'
import SkillsTable from './SkillsTable'
import './CareerLayoutEditor.css'

type Props = {
  layout: DocumentLayout
  careers: CareerEntry[]
  historyRows: number
  blankLineEnabled: boolean
  editingCommon: boolean
  disabled: boolean
  onChange: (
    update: (current: DocumentLayout) => DocumentLayout,
  ) => void
}

const defaultSkillColumnSample: SkillColumnSample = {
  category: '業務システム開発',
  technology: 'TypeScript、React',
  experience: '3年6か月',
  description: '画面設計から実装、テストまで担当できます。既存のコードを読み解き、機能追加や改善にも対応できます。',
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

/** 現在の書類のレイアウトを表示し、ヘッダー配置や列幅などの変更を既存の保存経路に渡す。 */
export function CareerLayoutEditor({
  layout,
  careers,
  historyRows,
  blankLineEnabled,
  editingCommon,
  disabled,
  onChange: updateLayout,
}: Props) {
  const careerHeaderLabel = useId()
  const sectionOrder = getCareerSectionOrder(layout)
  const historyFull = historyRows >= RESUME_HISTORY_INPUT_ROWS

  function moveSection(index: number, direction: -1 | 1) {
    updateLayout((current) => {
      const order = [...getCareerSectionOrder(current)]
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
      <ToggleButton
        value="history-blank-line"
        selected={blankLineEnabled}
        size="small"
        color="primary"
        disabled={disabled || (!blankLineEnabled && historyFull)}
        onChange={() => updateLayout((current) => ({ ...current, blankLineBetweenEducationAndEmployment: !blankLineEnabled }))}
      >
        学歴と職歴の間を1行空ける
      </ToggleButton>

      <h2>職務経歴書</h2>
      <h3 id={careerHeaderLabel}>職務経歴書の作成日・氏名の位置</h3>
      <FormControl disabled={disabled}>
        <RadioGroup
          row
          aria-labelledby={careerHeaderLabel}
          value={getCareerHeaderPosition(layout)}
          onChange={/** 現在編集中の書類に、作成日と氏名の配置を反映する。 */ (_, position) => {
            if (isCareerHeaderPosition(position)) {
              updateLayout((current) => ({ ...current, careerHeaderPosition: position }))
            }
          }}
        >
          <FormControlLabel value="below" control={<Radio />} label="タイトルの下" />
          <FormControlLabel value="beside" control={<Radio />} label="タイトルの右側" />
        </RadioGroup>
      </FormControl>

      <h3>技術・スキル表の列幅</h3>
      <p>列の境界をドラッグするか、左右キーで調整します。サンプル文字を編集して、折り返しを確認できます。</p>
      <div className="layout-skill-columns">
        <SkillsTable
          skills={[]}
          columnWidths={layout.skillColumnWidths}
          layoutAdjustment={{
            sample: layout.skillColumnSample ?? defaultSkillColumnSample,
            onWidthsChange: /** 調整した列幅を編集中の書類のレイアウトに反映する。 */ (skillColumnWidths) =>
              updateLayout((current) => ({ ...current, skillColumnWidths })),
            onSampleChange: /** 変更した列のサンプルだけを更新する。 */ (key, value) =>
              updateLayout((current) => ({
                ...current,
                skillColumnSample: { ...(current.skillColumnSample ?? defaultSkillColumnSample), [key]: value },
              })),
          }}
        />
      </div>

      <h3>セクションの順序と改ページ</h3>
      <p>
        項目の順序と、印刷時のページ位置を指定します。改ページの結果は印刷プレビューで確認してください。
      </p>

      {sectionOrder.map((sectionId, index) => (
        <fieldset key={sectionId} className="entry-row">
          <legend>{sectionLabels[sectionId]}{editingCommon && sectionId === 'selfPromotion' && '（企業別書類）'}</legend>

          <div className="career-layout-section-controls">
            <div className="actions">
              <RowMoveButtons
                rowLabel={sectionLabels[sectionId]}
                index={index}
                total={sectionOrder.length}
                disabled={disabled}
                onMove={(direction) => moveSection(index, direction)}
              />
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

      {careers.map((career, careerIndex) => (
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
