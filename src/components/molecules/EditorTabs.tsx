import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import type { ReactNode } from 'react'

export type EditorTab = 'basic' | 'resume' | 'career' | 'preview'

const editorTabs: { id: EditorTab; label: string }[] = [
  { id: 'basic', label: '基本情報' },
  { id: 'resume', label: '履歴書' },
  { id: 'career', label: '職務経歴書' },
  { id: 'preview', label: 'プレビュー' },
]

type EditorTabsProps = {
  activeTab: EditorTab
  onChange: (tab: EditorTab) => void
  disabled: boolean
}

export function EditorTabs({ activeTab, onChange, disabled }: EditorTabsProps) {
  return (
    <Tabs
      className="editor-tabs"
      aria-label="編集画面の切り替え"
      value={activeTab}
      onChange={(_event, tab: EditorTab) => onChange(tab)}
      variant="fullWidth"
    >
      {editorTabs.map(({ id, label }) => (
        <Tab
          key={id}
          id={`editor-tab-${id}`}
          aria-controls={`editor-panel-${id}`}
          value={id}
          label={label}
          disabled={disabled}
        />
      ))}
    </Tabs>
  )
}

type EditorTabPanelProps = {
  tab: EditorTab
  activeTab: EditorTab
  children: ReactNode
}

export function EditorTabPanel({ tab, activeTab, children }: EditorTabPanelProps) {
  const active = tab === activeTab

  return (
    <div
      role="tabpanel"
      id={`editor-panel-${tab}`}
      aria-labelledby={`editor-tab-${tab}`}
      hidden={!active}
      tabIndex={active ? 0 : undefined}
    >
      {active && children}
    </div>
  )
}
