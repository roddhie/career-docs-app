import type { ReactNode } from 'react'
import { EditorTabPanel, EditorTabs, type EditorTab } from '../molecules/EditorTabs'

type DocumentWorkspaceTemplateProps = {
  activeTab: EditorTab
  onTabChange: (tab: EditorTab) => void
  busy: boolean
  directoryPickerSupported: boolean
  statusMessage: string
  documentManagement: ReactNode
  tabPanels: Record<EditorTab, ReactNode>
  previewDocument: ReactNode
}

export function DocumentWorkspaceTemplate({
  activeTab,
  onTabChange,
  busy,
  directoryPickerSupported,
  statusMessage,
  documentManagement,
  tabPanels,
  previewDocument,
}: DocumentWorkspaceTemplateProps) {
  return (
    <main data-active-tab={activeTab}>
      <h1>履歴書・職務経歴書の作成</h1>

      {!directoryPickerSupported && (
        <p role="alert">
          このブラウザはフォルダ選択に対応していません。
          ChromeでローカルURLを開いてください。
        </p>
      )}

      {documentManagement}

      <p role="status">{statusMessage}</p>

      <EditorTabs activeTab={activeTab} onChange={onTabChange} disabled={busy} />

      <EditorTabPanel tab="basic" activeTab={activeTab}>
        {tabPanels.basic}
      </EditorTabPanel>

      <EditorTabPanel tab="resume" activeTab={activeTab}>
        {tabPanels.resume}
      </EditorTabPanel>

      <EditorTabPanel tab="career" activeTab={activeTab}>
        {tabPanels.career}
      </EditorTabPanel>

      <EditorTabPanel tab="preview" activeTab={activeTab}>
        {tabPanels.preview}
      </EditorTabPanel>

      {previewDocument}
    </main>
  )
}
