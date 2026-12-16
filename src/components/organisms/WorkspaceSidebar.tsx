/**
 * @file アプリの画面へ直接移動する項目と、開閉できるプレビューグループを備えたサイドバーを定義する。
 */
import { useState, type ReactNode } from 'react'
import Button from '@mui/material/Button'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'

export type WorkspaceScreen = 'home' | 'basic' | 'resume' | 'career' | 'resumePreview' | 'careerPreview' | 'resumeLayout' | 'careerLayout' | 'selection' | 'comparison' | 'guide'

type Props = {
  screen: WorkspaceScreen
  busy: boolean
  onNavigate: (screen: WorkspaceScreen) => void
}

/** 子項目の表示を切り替える親ボタンと、対応する子項目の一覧を表示する。 */
function SidebarGroup({
  title, id, open, busy, onToggle, children,
}: {
  title: string
  id: string
  open: boolean
  busy: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <ListItem disablePadding className="workspace-nav-group">
      <ListItemButton
        component="button"
        type="button"
        disabled={busy}
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
      >
        {title}
        <span className="workspace-nav-chevron" aria-hidden="true" />
      </ListItemButton>
      <List id={id} className="workspace-nav-children" disablePadding hidden={!open}>{children}</List>
    </ListItem>
  )
}

/** 現在の画面を示し、画面遷移とプレビュー・モバイルメニューの開閉を扱う。 */
export function WorkspaceSidebar({ screen, busy, onNavigate }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [layoutOpen, setLayoutOpen] = useState(false)

  /** 1画面分のナビゲーションボタンを作り、遷移時にモバイルメニューを閉じる。 */
  function item(target: WorkspaceScreen, title: string) {
    return (
      <ListItem disablePadding>
        <ListItemButton
          component="button"
          type="button"
          disabled={busy}
          selected={screen === target}
          aria-current={screen === target ? 'page' : undefined}
          onClick={/** 選んだ画面に移動し、モバイルメニューを閉じる。 */ () => {
            if (screen !== target) setMobileOpen(false)
            onNavigate(target)
          }}
        >
          {title}
        </ListItemButton>
      </ListItem>
    )
  }

  return (
    <aside className="workspace-sidebar">
      <div className="workspace-sidebar-header">
        <span>キャリア書類</span>
        <Button
          className="workspace-menu-toggle"
          variant="outlined"
          type="button"
          aria-expanded={mobileOpen}
          aria-controls="workspace-navigation"
          onClick={/** モバイルメニューの表示を切り替える。 */ () => setMobileOpen(/** 現在と逆の開閉状態を返す。 */ (open) => !open)}
        >
          メニュー
        </Button>
      </div>
      <nav id="workspace-navigation" aria-label="画面の移動" data-mobile-open={mobileOpen}>
        <List disablePadding>
          {item('home', 'Home')}
          {item('basic', '基本情報')}
          {item('resume', '履歴書')}
          {item('career', '職務経歴書')}
          {item('selection', '応募状況')}
          {item('comparison', '応募先比較')}
          <SidebarGroup title="プレビュー" id="workspace-preview-links" open={previewOpen} busy={busy}
            onToggle={/** プレビューの子項目の表示を切り替える。 */ () => setPreviewOpen(/** 現在と逆の開閉状態を返す。 */ (open) => !open)}>
            {item('resumePreview', '履歴書プレビュー')}
            {item('careerPreview', '職務経歴書プレビュー')}
          </SidebarGroup>
          <SidebarGroup title="レイアウト設定" id="workspace-layout-links" open={layoutOpen} busy={busy}
            onToggle={() => setLayoutOpen((open) => !open)}>
            {item('resumeLayout', '履歴書レイアウト')}
            {item('careerLayout', '職務経歴書レイアウト')}
          </SidebarGroup>
          {item('guide', 'Guide')}
        </List>
      </nav>
    </aside>
  )
}
