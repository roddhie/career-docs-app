/** @file 帳票に合わせた複数行入力欄と、必要に応じて本文の文字数を表示する。 */
import InputBase from '@mui/material/InputBase'
import { useId } from 'react'
import './DocumentMultilineField.css'

type DocumentMultilineFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  className?: string
  hideLabel?: boolean
  showCharacterCount?: boolean
  error?: boolean
}

const graphemeSegmenter = new Intl.Segmenter('ja', { granularity: 'grapheme' })

/** 結合文字や絵文字の並びを、見た目どおり1文字として数える。 */
function countGraphemes(value: string): number {
  return Array.from(graphemeSegmenter.segment(value)).length
}

/** 渡された本文を編集する入力欄と、指定時はその本文の文字数を描画する。 */
export function DocumentMultilineField({
  label,
  value,
  onChange,
  className,
  hideLabel = false,
  showCharacterCount = false,
  error = false,
}: DocumentMultilineFieldProps) {
  const id = useId()
  const countId = showCharacterCount ? `${id}-character-count` : undefined
  return (
    <div className={className ? `document-multiline-field ${className}` : 'document-multiline-field'}>
      {(!hideLabel || showCharacterCount) && (
        <div className="document-multiline-heading">
          {!hideLabel && <label htmlFor={id}>{label}</label>}
          {showCharacterCount && (
            <span className="document-multiline-count" id={countId}>
              現在の文字数：{countGraphemes(value)}文字
            </span>
          )}
        </div>
      )}
      <InputBase
        id={id}
        className="document-multiline-input"
        fullWidth
        error={error}
        multiline
        inputComponent="textarea"
        rows={1}
        value={value}
        slotProps={{ input: {
          'aria-label': hideLabel ? label : undefined,
          'aria-describedby': countId,
        } }}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
