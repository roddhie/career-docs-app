import type {
  ApplicationDocument,
  ContactAddress,
  DatedEntry,
  PersonalProfile,
} from '../types/documents'
import Button from '@mui/material/Button'
import InputBase from '@mui/material/InputBase'
import { useId, useRef, useState, type CSSProperties } from 'react'
import {
  countResumeTextLines,
  RESUME_HISTORY_INPUT_ROWS,
  RESUME_QUALIFICATION_ROWS,
  RESUME_TEXT_LIMITS,
} from '../utils/resumeLayout'
import RowActionButton from './RowActionButton'
import { CheckboxField } from './molecules/CheckboxField'
import { DocumentMultilineField } from './molecules/DocumentMultilineField'
import { LabeledTextField, type LabeledTextFieldType } from './molecules/LabeledTextField'
import './ResumeEditor.css'

type ResumeEditorProps = {
  profile: PersonalProfile
  disabled: boolean
  section: 'resume' | 'basic'
  onProfileChange: (patch: Partial<PersonalProfile>) => void
  document?: {
    application: ApplicationDocument
    onChange: (update: (current: ApplicationDocument) => ApplicationDocument) => void
  }
}

function ResumeTextField({ label, value, field, onChange }: {
  label: string
  value: string
  field: keyof typeof RESUME_TEXT_LIMITS
  onChange: (value: string) => void
}) {
  const { lines } = RESUME_TEXT_LIMITS[field]
  const composing = useRef(false)
  const [draft, setDraft] = useState<string | null>(null)
  const [rejected, setRejected] = useState(false)

  function updateValue(next: string) {
    if (next === value) return

    const nextLines = countResumeTextLines(next)
    if (nextLines > lines) {
      // 旧データが上限を超えていても、内容を減らす編集は受け付ける。
      const currentLines = countResumeTextLines(value)
      const reducesOverflow = nextLines < currentLines
        || (nextLines === currentLines && next.length < value.length)
      if (!reducesOverflow) {
        setRejected(true)
        return
      }
    }

    setRejected(false)
    onChange(next)
  }

  return (
    <div
      className="resume-text-field"
      style={{ '--document-input-rows': lines } as CSSProperties}
      onCompositionStart={() => { composing.current = true }}
      onCompositionEnd={(event) => {
        composing.current = false
        setDraft(null)
        if (event.target instanceof HTMLTextAreaElement) updateValue(event.target.value)
      }}
    >
      <DocumentMultilineField
        label={`${label}（最大${lines}行）`}
        value={draft ?? value}
        onChange={(next) => {
          if (composing.current) setDraft(next)
          else updateValue(next)
        }}
      />
      {rejected && <p role="status">改行と折り返しを含めて{lines}行以内にしてください。</p>}
    </div>
  )
}

type EntryEditorProps = {
  title: string
  entries: DatedEntry[]
  maxRows: number
  showRowCount?: boolean
  onChange: (entries: DatedEntry[]) => void
}

type AddressEditorProps = {
  title: string
  address: ContactAddress
  disabled: boolean
  onChange: (address: ContactAddress) => void
}

const personalFields: {
  key:
    | 'fullName'
    | 'fullNameKana'
    | 'birthDate'
    | 'gender'
    | 'phone'
    | 'email'
  label: string
  type: LabeledTextFieldType
  className?: string
}[] = [
  { key: 'fullName', label: '氏名', type: 'text' },
  { key: 'fullNameKana', label: 'ふりがな', type: 'text' },
  { key: 'birthDate', label: '生年月日', type: 'date' },
  { key: 'gender', label: '性別（任意・空欄可）', type: 'text' },
  { key: 'phone', label: '電話番号', type: 'tel', className: 'resume-personal-field-wide' },
  { key: 'email', label: 'メールアドレス', type: 'email', className: 'resume-personal-field-wide' },
]

const addressFields: {
  key: keyof ContactAddress
  label: string
}[] = [
  { key: 'postalCode', label: '郵便番号' },
  { key: 'address', label: '住所' },
  { key: 'addressKana', label: '住所のふりがな' },
]

function AddressEditor({
  title,
  address,
  disabled,
  onChange,
}: AddressEditorProps) {
  return (
    <div className="resume-address-fields">
      <h3>{title}</h3>

      {addressFields.map((field) => (
        <LabeledTextField
          key={field.key}
          className={field.key === 'addressKana' ? 'resume-address-kana-field' : undefined}
          label={field.label}
          value={address[field.key]}
          disabled={disabled}
          onChange={(value) => onChange({ ...address, [field.key]: value })}
        />
      ))}
    </div>
  )
}

function singleLineDescription(value: string) {
  return value.replace(/[\r\n]+/g, ' ')
}

function EntryEditor({
  title,
  entries,
  maxRows,
  showRowCount = false,
  onChange,
}: EntryEditorProps) {
  const id = useId()
  const canAddEntry = entries.length < maxRows

  function insertEntry(index: number, source?: DatedEntry) {
    if (!canAddEntry) return

    const nextEntries = [...entries]
    nextEntries.splice(index, 0, {
      year: '',
      month: '',
      description: '',
      ...source,
      id: crypto.randomUUID(),
    })
    onChange(nextEntries)
  }

  function updateEntry(
    index: number,
    field: 'year' | 'month' | 'description',
    value: string,
  ) {
    onChange(
      entries.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, [field]: value } : entry,
      ),
    )
  }

  function removeEntry(index: number) {
    if (!window.confirm(`${title}の${index + 1}行目を削除しますか？`)) {
      return
    }

    onChange(entries.filter((_, entryIndex) => entryIndex !== index))
  }

  function moveEntry(index: number, direction: -1 | 1) {
    const targetIndex = index + direction

    if (targetIndex < 0 || targetIndex >= entries.length) return

    const reordered = [...entries]
    const [entry] = reordered.splice(index, 1)
    reordered.splice(targetIndex, 0, entry)
    onChange(reordered)
  }

  return (
    <section className="entry-editor">
      <h3>
        {title}
        {showRowCount && (
          <span className="resume-entry-count">現在 {entries.length} / {maxRows}行</span>
        )}
      </h3>

      {entries.length === 0 && (
        <div className="resume-entry-actions">
          <RowActionButton
            action="add"
            rowLabel={title}
            disabled={!canAddEntry}
            onClick={() => insertEntry(0)}
          />
        </div>
      )}

      {entries.map((entry, index) => {
        const rowLabel = `${title} ${index + 1}行目`

        return (
          <fieldset key={entry.id} className="resume-entry-row">
            <legend>{rowLabel}</legend>

            <div className="resume-entry-with-actions">
              <div className="resume-entry-move-buttons">
                <RowActionButton
                  action="up"
                  rowLabel={rowLabel}
                  disabled={index === 0}
                  onClick={() => moveEntry(index, -1)}
                />
                <RowActionButton
                  action="down"
                  rowLabel={rowLabel}
                  disabled={index === entries.length - 1}
                  onClick={() => moveEntry(index, 1)}
                />
              </div>

              <div className="resume-entry-fields">
                <label>
                  年（西暦）
                  <input
                    inputMode="numeric"
                    maxLength={4}
                    value={entry.year}
                    onChange={(event) => updateEntry(index, 'year', event.target.value)}
                  />
                </label>

                <label>
                  月
                  <input
                    inputMode="numeric"
                    maxLength={2}
                    value={entry.month}
                    onChange={(event) => updateEntry(index, 'month', event.target.value)}
                  />
                </label>

                <div className="resume-entry-description">
                  <label htmlFor={`${id}-description-${index}`}>内容</label>
                  <InputBase
                    id={`${id}-description-${index}`}
                    fullWidth
                    value={singleLineDescription(entry.description)}
                    onChange={(event) => updateEntry(index, 'description', event.target.value)}
                    slotProps={{
                      input: {
                        onPaste: (event) => {
                          const pasted = event.clipboardData.getData('text/plain')
                          const singleLine = singleLineDescription(pasted)
                          if (pasted === singleLine) return

                          event.preventDefault()
                          const input = event.currentTarget
                          const start = input.selectionStart ?? input.value.length
                          const end = input.selectionEnd ?? start
                          input.setRangeText(singleLine, start, end, 'end')
                          updateEntry(index, 'description', input.value)
                        },
                      },
                    }}
                  />
                </div>
              </div>

              <div className="resume-entry-actions">
                <RowActionButton
                  action="add"
                  rowLabel={`${rowLabel}の下`}
                  disabled={!canAddEntry}
                  onClick={() => insertEntry(index + 1)}
                />
                <RowActionButton
                  action="duplicate"
                  rowLabel={rowLabel}
                  disabled={!canAddEntry}
                  onClick={() => insertEntry(index + 1, entry)}
                />
                <RowActionButton
                  action="delete"
                  rowLabel={rowLabel}
                  onClick={() => removeEntry(index)}
                />
              </div>
            </div>
          </fieldset>
        )
      })}
    </section>
  )
}

export default function ResumeEditor({
  profile,
  disabled,
  section,
  onProfileChange,
  document,
}: ResumeEditorProps) {
  const blankLineEnabled = document?.application.resume.blankLineBetweenEducationAndEmployment ?? false
  const blankLineCount = blankLineEnabled ? 1 : 0
  const historyRowLimit = RESUME_HISTORY_INPUT_ROWS
  const historyCount = profile.education.length + profile.employment.length + blankLineCount

  return (
    <fieldset className="document-editor" disabled={disabled}>
      <legend>
        {section === 'basic' ? (document ? '応募先・基本情報' : '基本情報') : '履歴書の編集'}
      </legend>

      {section === 'basic' && (
        <>
          {document && (
            <>
              <div className="resume-application-fields">
                <LabeledTextField
                  label="応募先企業"
                  value={document.application.companyName}
                  disabled={disabled}
                  onChange={(companyName) => document.onChange((current) => ({ ...current, companyName }))}
                />

                <LabeledTextField
                  label="書類の日付"
                  type="date"
                  value={document.application.documentDate}
                  disabled={disabled}
                  onChange={(documentDate) => document.onChange((current) => ({ ...current, documentDate }))}
                />
              </div>

              <LabeledTextField
                className="resume-job-title-field"
                label="応募職種"
                value={document.application.jobTitle}
                disabled={disabled}
                onChange={(jobTitle) => document.onChange((current) => ({ ...current, jobTitle }))}
              />

              <h3>基本情報</h3>
            </>
          )}

          <div className="resume-personal-fields">
            {personalFields.map((field) => (
              <LabeledTextField
                key={field.key}
                className={field.className}
                label={field.label}
                type={field.type}
                value={profile[field.key]}
                disabled={disabled}
                onChange={(value) => onProfileChange({ [field.key]: value })}
              />
            ))}
          </div>

          <AddressEditor
            title="現住所"
            address={profile.currentAddress}
            disabled={disabled}
            onChange={(address) => onProfileChange({ currentAddress: address })}
          />

          <CheckboxField
            label="連絡先は現住所と同じ"
            checked={profile.useCurrentAddressForContact}
            disabled={disabled}
            onChange={(useCurrentAddressForContact) =>
              onProfileChange({ useCurrentAddressForContact })
            }
          />

          {!profile.useCurrentAddressForContact && (
            <AddressEditor
              title="別の連絡先"
              address={profile.contactAddress}
              disabled={disabled}
              onChange={(address) => onProfileChange({ contactAddress: address })}
            />
          )}
        </>
      )}

      {section === 'resume' && (
        <>
          <p>「学歴」「職歴」は印刷時に自動で追加されます。</p>

          <EntryEditor
            title="学歴"
            entries={profile.education}
            maxRows={historyRowLimit - profile.employment.length - blankLineCount}
            onChange={(entries) => onProfileChange({ education: entries })}
          />

          <EntryEditor
            title="職歴"
            entries={profile.employment}
            maxRows={historyRowLimit - profile.education.length - blankLineCount}
            onChange={(entries) => onProfileChange({ employment: entries })}
          />

          <div className="resume-history-options">
            <span>学歴・職歴は現在 {historyCount} / {historyRowLimit}行</span>
            {document && (
              <Button
                className="resume-history-gap-toggle"
                type="button"
                variant={blankLineEnabled ? 'contained' : 'outlined'}
                startIcon={
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 21V4m0 1h14l-3 4 3 4H5" />
                  </svg>
                }
                aria-pressed={blankLineEnabled}
                disabled={!blankLineEnabled && historyCount >= historyRowLimit}
                onClick={() =>
                  document.onChange((current) => ({
                    ...current,
                    resume: {
                      ...current.resume,
                      blankLineBetweenEducationAndEmployment:
                        !current.resume.blankLineBetweenEducationAndEmployment,
                    },
                  }))
                }
              >
                学歴と職歴の間を1行空ける
              </Button>
            )}
          </div>
          {historyCount > historyRowLimit && (
            <p role="alert">学歴・職歴は空行を含めて合計{historyRowLimit}行以内に調整してください。</p>
          )}

          <EntryEditor
            title="免許・資格"
            entries={profile.qualifications}
            maxRows={RESUME_QUALIFICATION_ROWS}
            showRowCount
            onChange={(entries) => onProfileChange({ qualifications: entries })}
          />

          {profile.qualifications.length > RESUME_QUALIFICATION_ROWS && (
            <p role="alert">免許・資格の行数を{RESUME_QUALIFICATION_ROWS}行以内に調整してください。</p>
          )}

          {document && (
            <>
              <h3>志望動機・本人希望</h3>

              <ResumeTextField
                field="motivation"
                label="志望の動機、特技、アピールポイントなど"
                value={document.application.resume.motivation}
                onChange={(motivation) =>
                  document.onChange((current) => ({
                    ...current,
                    resume: { ...current.resume, motivation },
                  }))
                }
              />

              <ResumeTextField
                field="personalRequests"
                label="本人希望記入欄"
                value={document.application.resume.personalRequests}
                onChange={(personalRequests) =>
                  document.onChange((current) => ({
                    ...current,
                    resume: { ...current.resume, personalRequests },
                  }))
                }
              />

            </>
          )}
        </>
      )}
    </fieldset>
  )
}
