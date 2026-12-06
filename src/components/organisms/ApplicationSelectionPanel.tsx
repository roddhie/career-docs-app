/**
 * @file 応募案件ごとの選考段階、質問と回答、確認状態、日付付きメモを表示・編集する。
 */
import { useId, useRef, useState } from 'react'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { selectionStages, type SelectionNote, type SelectionQuestion, type SelectionRecord, type SelectionStage } from '../../data/applicationSelection'
import { formatLocalDate } from '../../utils/localDate'

type QuestionFilter = 'all' | 'unreviewed' | 'reviewed'

type Props = {
  companyName: string
  jobTitle: string
  fileName: string | null
  record: SelectionRecord
  busy: boolean
  onChange: (update: (record: SelectionRecord) => SelectionRecord) => void
}

/** 開いている案件の記録を受け取り、質問の展開・絞り込みと入力内容の変更を扱う。 */
export function ApplicationSelectionPanel({ companyName, jobTitle, fileName, record, busy, onChange }: Props) {
  const id = useId()
  const [filter, setFilter] = useState<QuestionFilter>('all')
  const [openQuestion, setOpenQuestion] = useState<string | null>(null)
  const [newQuestion, setNewQuestion] = useState<string | null>(null)
  const [newNote, setNewNote] = useState<string | null>(null)
  const filterControl = useRef<HTMLDivElement>(null)

  const shownQuestions = record.questions.filter((question) =>
    filter === 'all' || question.reviewed === (filter === 'reviewed'),
  )

  /** 未確認の質問を追加して展開し、質問文をすぐ入力できるようにする。 */
  function addQuestion() {
    const question = { id: crypto.randomUUID(), prompt: '', answer: '', reviewed: false }
    onChange((current) => ({ ...current, questions: [...current.questions, question] }))
    if (filter === 'reviewed') setFilter('unreviewed')
    setOpenQuestion(question.id)
    setNewQuestion(question.id)
  }

  /** 指定した質問を更新し、確認状態の変更で行が非表示になるときは絞り込みにフォーカスを移す。 */
  function editQuestion(questionId: string, patch: Partial<SelectionQuestion>) {
    if (patch.reviewed !== undefined && filter !== 'all' && patch.reviewed !== (filter === 'reviewed')) {
      filterControl.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    }
    onChange((current) => ({
      ...current,
      questions: current.questions.map((question) => question.id === questionId ? { ...question, ...patch } : question),
    }))
  }

  /** 当日の日付を入れたメモを末尾に追加し、本文にフォーカスを移す。 */
  function addNote() {
    const note = { id: crypto.randomUUID(), date: formatLocalDate(new Date()), body: '' }
    onChange((current) => ({ ...current, notes: [...current.notes, note] }))
    setNewNote(note.id)
  }

  /** メモIDを使って、選んだメモの日付または本文を変更する。 */
  function editNote(noteId: string, patch: Partial<SelectionNote>) {
    onChange((current) => ({
      ...current,
      notes: current.notes.map((note) => note.id === noteId ? { ...note, ...patch } : note),
    }))
  }

  return (
    <Stack spacing={3} sx={{ minWidth: 0 }}>
      <Paper component="section" variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={1.5} direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
          <Stack sx={{ minWidth: 0 }}>
            <Typography component="h2" variant="h6" sx={{ overflowWrap: 'anywhere' }}>{companyName || '企業名未入力'}</Typography>
            <Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>応募職種：{jobTitle || '未入力'}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{fileName ?? '未保存の書類'}</Typography>
          </Stack>
          <TextField
            id={`${id}-stage`}
            select
            size="small"
            label="選考段階"
            value={record.stage}
            disabled={busy}
            onChange={(event) => onChange((current) => ({ ...current, stage: event.target.value as SelectionStage }))}
            sx={{ minWidth: { sm: '10rem' }, flexShrink: 0 }}
          >
            {selectionStages.map(({ value, label }) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
          </TextField>
        </Stack>
      </Paper>

      <Stack component="section" spacing={1.5} aria-labelledby={`${id}-questions`}>
        <Typography id={`${id}-questions`} component="h2" variant="h6">質問と回答</Typography>
        <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button type="button" variant="outlined" disabled={busy} onClick={addQuestion}>質問を追加</Button>
          <ToggleButtonGroup
            ref={filterControl}
            value={filter}
            exclusive
            size="small"
            aria-label="質問の絞り込み"
            disabled={busy}
            onChange={(_, next: QuestionFilter | null) => { if (next) setFilter(next) }}
          >
            <ToggleButton value="all">すべて</ToggleButton>
            <ToggleButton value="unreviewed">未確認</ToggleButton>
            <ToggleButton value="reviewed">確認済み</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        {shownQuestions.length === 0 && (
          <Typography color="text.secondary">
            {record.questions.length === 0 ? 'まだ質問はありません。「質問を追加」から登録できます。' : '選んだ確認状態の質問はありません。'}
          </Typography>
        )}
        <div>
          {shownQuestions.map((question) => {
            const summaryId = `${id}-question-${question.id}`
            const expanded = openQuestion === question.id
            return (
              <Accordion
                key={question.id}
                variant="outlined"
                disableGutters
                expanded={expanded}
                disabled={busy}
                onChange={(_, open) => setOpenQuestion(open ? question.id : null)}
                slotProps={{ transition: { unmountOnExit: true } }}
              >
                <AccordionSummary id={summaryId} aria-controls={`${summaryId}-panel`} expandIcon={<span aria-hidden="true">⌄</span>}>
                  <Stack component="span" direction="row" spacing={1} sx={{ alignItems: 'center', width: '100%', minWidth: 0, pr: 1 }}>
                    <Typography component="span" sx={{ flex: 1, minWidth: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {question.prompt.trim() || '質問文を入力'}
                    </Typography>
                    <Chip component="span" size="small" color={question.reviewed ? 'success' : 'default'} label={question.reviewed ? '確認済み' : '未確認'} />
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  <Stack spacing={1.5}>
                    <TextField
                      id={`${summaryId}-prompt`}
                      label="質問文"
                      multiline
                      minRows={2}
                      value={question.prompt}
                      disabled={busy}
                      autoFocus={newQuestion === question.id}
                      onFocus={() => { if (newQuestion === question.id) setNewQuestion(null) }}
                      onChange={(event) => editQuestion(question.id, { prompt: event.target.value })}
                    />
                    <TextField
                      id={`${summaryId}-answer`}
                      label="回答"
                      multiline
                      minRows={3}
                      value={question.answer}
                      disabled={busy}
                      onChange={(event) => editQuestion(question.id, { answer: event.target.value })}
                    />
                    <FormControlLabel
                      label="確認済みにする"
                      control={<Switch checked={question.reviewed} disabled={busy} onChange={(_, reviewed) => editQuestion(question.id, { reviewed })} />}
                    />
                  </Stack>
                </AccordionDetails>
              </Accordion>
            )
          })}
        </div>
      </Stack>

      <Stack component="section" spacing={1.5} aria-labelledby={`${id}-notes`}>
        <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography id={`${id}-notes`} component="h2" variant="h6">日付付きメモ</Typography>
          <Button type="button" variant="outlined" disabled={busy} onClick={addNote}>メモを追加</Button>
        </Stack>
        {record.notes.length === 0 && <Typography color="text.secondary">まだメモはありません。</Typography>}
        {record.notes.map((note, index) => (
          <Paper key={note.id} variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={1.5}>
              <TextField
                id={`${id}-date-${note.id}`}
                label={`メモ${index + 1}の日付`}
                type="date"
                size="small"
                slotProps={{ inputLabel: { shrink: true } }}
                value={note.date}
                disabled={busy}
                onChange={(event) => editNote(note.id, { date: event.target.value })}
                sx={{ alignSelf: 'flex-start' }}
              />
              <TextField
                id={`${id}-body-${note.id}`}
                label={`メモ${index + 1}の本文`}
                multiline
                minRows={3}
                value={note.body}
                disabled={busy}
                autoFocus={newNote === note.id}
                onFocus={() => { if (newNote === note.id) setNewNote(null) }}
                onChange={(event) => editNote(note.id, { body: event.target.value })}
              />
            </Stack>
          </Paper>
        ))}
      </Stack>
    </Stack>
  )
}
