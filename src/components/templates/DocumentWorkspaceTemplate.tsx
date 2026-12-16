/**
 * @file サイドバー、操作領域、印刷対象の帳票を配置する共通テンプレートを定義する。
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { WorkspaceSidebar, type WorkspaceScreen } from '../organisms/WorkspaceSidebar'
import './DocumentWorkspaceTemplate.css'

const titles: Record<WorkspaceScreen, string> = {
  home: '履歴書・職務経歴書の作成',
  basic: '基本情報',
  resume: '履歴書の編集',
  career: '職務経歴書の編集',
  resumePreview: '履歴書プレビュー',
  careerPreview: '職務経歴書プレビュー',
  resumeLayout: '履歴書レイアウト',
  careerLayout: '職務経歴書レイアウト',
  selection: '応募状況',
  comparison: '応募先比較',
  guide: 'Guide',
}

type Props = {
  screen: WorkspaceScreen
  onNavigate: (screen: WorkspaceScreen) => void
  busy: boolean
  statusMessage: string
  toolbar?: ReactNode
  children: ReactNode
  previewDocument?: ReactNode
  /** 編集画面では帳票を計測可能な状態で保持し、印刷時にのみ表示する。 */
  printOnly?: boolean
}

/** 現在の画面の内容を描画し、画面遷移時に見出しへフォーカスを移す。 */
export function DocumentWorkspaceTemplate({ screen, onNavigate, busy, statusMessage, toolbar, children, previewDocument, printOnly = false }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const main = useRef<HTMLElement>(null)
  const previousScreen = useRef(screen)
  const ownsTitle = screen === 'guide'

  useEffect(/** 画面遷移後に見出しへフォーカスし、原稿が見出しを持つ画面ではメイン領域に移す。 */ () => {
    if (previousScreen.current !== screen) (heading.current ?? main.current)?.focus()
    previousScreen.current = screen
  }, [screen])

  return (
    <div className="workspace-shell">
      <WorkspaceSidebar screen={screen} busy={busy} onNavigate={onNavigate} />
      <main ref={main} className="workspace-main" data-screen={screen} aria-label={ownsTitle ? titles[screen] : undefined} tabIndex={ownsTitle ? -1 : undefined}>
        {!ownsTitle && (
          <div className="workspace-ui">
            <h1 ref={heading} tabIndex={-1}>{titles[screen]}</h1>
            {!toolbar && <p className="workspace-status" role="status">{statusMessage}</p>}
          </div>
        )}
        {toolbar && (
          <div className="workspace-edit-header">
            {toolbar}
            <p className="workspace-status" role="status">{statusMessage}</p>
          </div>
        )}
        <div className="workspace-ui">
          {children}
        </div>
        {previewDocument && (
          <div
            className={printOnly ? 'workspace-preview workspace-print-only' : 'workspace-preview workspace-scroll'}
            role={printOnly ? undefined : 'region'}
            aria-label={printOnly ? undefined : titles[screen]}
            aria-hidden={printOnly ? true : undefined}
            tabIndex={printOnly ? undefined : 0}
          >
            {previewDocument}
          </div>
        )}
      </main>
    </div>
  )
}
