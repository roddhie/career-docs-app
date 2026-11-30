import type {
  ApplicationDocument,
  ContactAddress,
  DatedEntry,
  PersonalProfile,
} from '../types/documents'
import RowActionButton from './RowActionButton'
import { LabeledTextField } from './molecules/LabeledTextField'
import './ResumeEditor.css'

type ResumeEditorProps = {
  application: ApplicationDocument
  disabled: boolean
  section: 'resume' | 'basic'
  onChange: (
    update: (current: ApplicationDocument) => ApplicationDocument,
  ) => void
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
  type: string
}[] = [
  { key: 'fullName', label: '氏名', type: 'text' },
  { key: 'fullNameKana', label: 'ふりがな', type: 'text' },
  { key: 'birthDate', label: '生年月日', type: 'date' },
  { key: 'gender', label: '性別（任意・空欄可）', type: 'text' },
  { key: 'phone', label: '電話番号', type: 'tel' },
  { key: 'email', label: 'メールアドレス', type: 'email' },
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

function EntryEditor({
  title,
  entries,
  maxRows,
  showRowCount = false,
  onChange,
}: EntryEditorProps) {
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

                <label>
                  内容
                  <textarea
                    rows={1}
                    value={entry.description}
                    onChange={(event) => updateEntry(index, 'description', event.target.value)}
                  />
                </label>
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
  application,
  disabled,
  section,
  onChange,
}: ResumeEditorProps) {
  const profile = application.profile
  const blankLineEnabled = application.resume.blankLineBetweenEducationAndEmployment ?? false
  const blankLineCount = blankLineEnabled ? 1 : 0
  const historyRowLimit = 21
  const historyCount = profile.education.length + profile.employment.length + blankLineCount

  function updateProfile(patch: Partial<PersonalProfile>) {
    onChange((current) => ({
      ...current,
      profile: {
        ...current.profile,
        ...patch,
      },
    }))
  }

  return (
    <fieldset className="document-editor" disabled={disabled}>
      <legend>
        {section === 'basic' ? '応募先・基本情報' : '履歴書の編集'}
      </legend>

      {section === 'basic' && (
        <>
          <div className="resume-application-fields">
            <label>
              応募先企業
              <input
                value={application.companyName}
                onChange={(event) => {
                  const value = event.target.value
                  onChange((current) => ({ ...current, companyName: value }))
                }}
              />
            </label>

            <label>
              書類の日付
              <input
                type="date"
                value={application.documentDate}
                onChange={(event) => {
                  const value = event.target.value
                  onChange((current) => ({ ...current, documentDate: value }))
                }}
              />
            </label>
          </div>

          <label>
            応募職種
            <input
              value={application.jobTitle}
              onChange={(event) => {
                const value = event.target.value
                onChange((current) => ({ ...current, jobTitle: value }))
              }}
            />
          </label>

          <h3>基本情報</h3>

          <div className="resume-personal-fields">
            {personalFields.map((field) => (
              <label key={field.key}>
                {field.label}
                <input
                  type={field.type}
                  value={profile[field.key]}
                  onChange={(event) =>
                    updateProfile({ [field.key]: event.target.value })
                  }
                />
              </label>
            ))}
          </div>

          <AddressEditor
            title="現住所"
            address={profile.currentAddress}
            disabled={disabled}
            onChange={(address) => updateProfile({ currentAddress: address })}
          />

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={profile.useCurrentAddressForContact}
              onChange={(event) =>
                updateProfile({
                  useCurrentAddressForContact: event.target.checked,
                })
              }
            />
            連絡先は現住所と同じ
          </label>

          {!profile.useCurrentAddressForContact && (
            <AddressEditor
              title="別の連絡先"
              address={profile.contactAddress}
              disabled={disabled}
              onChange={(address) => updateProfile({ contactAddress: address })}
            />
          )}
        </>
      )}

      {section === 'resume' && (
        <>
      <p>「学歴」「職歴」「以上」は印刷時に自動で追加されます。</p>

      <EntryEditor
        title="学歴"
        entries={profile.education}
        maxRows={historyRowLimit - profile.employment.length - blankLineCount}
        onChange={(entries) => updateProfile({ education: entries })}
      />

      <EntryEditor
        title="職歴"
        entries={profile.employment}
        maxRows={historyRowLimit - profile.education.length - blankLineCount}
        onChange={(entries) => updateProfile({ employment: entries })}
      />

      <div className="resume-history-options">
        <span>学歴・職歴は現在 {historyCount} / {historyRowLimit}行</span>
        <button
          className="resume-history-gap-toggle"
          type="button"
          aria-pressed={blankLineEnabled}
          disabled={!blankLineEnabled && historyCount >= historyRowLimit}
          onClick={() =>
            onChange((current) => ({
              ...current,
              resume: {
                ...current.resume,
                blankLineBetweenEducationAndEmployment:
                  !current.resume.blankLineBetweenEducationAndEmployment,
              },
            }))
          }
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 21V4m0 1h14l-3 4 3 4H5" />
          </svg>
          学歴と職歴の間を1行空ける
        </button>
      </div>
      {historyCount > historyRowLimit && (
        <p role="alert">学歴・職歴は空行を含めて合計21行以内に調整してください。</p>
      )}

      <EntryEditor
        title="免許・資格"
        entries={profile.qualifications}
        maxRows={8}
        showRowCount
        onChange={(entries) => updateProfile({ qualifications: entries })}
      />

      {profile.qualifications.length > 8 && (
        <p role="alert">免許・資格の行数を8行以内に調整してください。</p>
      )}

      <h3>志望動機・本人希望</h3>

      <label className="resume-text-field">
        志望の動機、特技、アピールポイントなど
        <textarea
          rows={6}
          value={application.resume.motivation}
          onChange={(event) => {
            const value = event.target.value
            onChange((current) => ({
              ...current,
              resume: { ...current.resume, motivation: value },
            }))
          }}
        />
      </label>

      <label className="resume-text-field">
        本人希望記入欄
        <textarea
          rows={4}
          value={application.resume.personalRequests}
          onChange={(event) => {
            const value = event.target.value
            onChange((current) => ({
              ...current,
              resume: { ...current.resume, personalRequests: value },
            }))
          }}
        />
      </label>

        </>
      )}
    </fieldset>
  )
}
