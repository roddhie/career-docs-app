/** @file ビルドに含まれる操作ガイドを読み込み、画面幅に合わせて本文と目次を配置する。 */
import type { ReactNode } from 'react'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import howToMarkdown from '../../../docs/HowTo.md?raw'
import { MarkdownViewer } from '../molecules/MarkdownViewer'
import './HowToPage.css'

/** 広い画面では右側に目次を表示し、狭い画面ではキーボード操作可能な折りたたみを使う。 */
function HowToContents({ children }: { children?: ReactNode }) {
  const wide = useMediaQuery('(min-width: 1150px)', { noSsr: true })
  return (
    <Paper component="nav" variant="outlined" className="howto-contents" aria-label="このページの目次">
      {wide ? (
        <>
          <Typography component="p" className="howto-contents-title">目次</Typography>
          {children}
        </>
      ) : (
        <details>
          <summary>目次</summary>
          {children}
        </details>
      )}
    </Paper>
  )
}

/** HowToの原稿を共通ビューアに渡し、読み終えた後にページの先頭へ戻るリンクを表示する。 */
export function HowToPage() {
  return (
    <section id="howto-top" className="howto-page" tabIndex={-1}>
      <MarkdownViewer markdown={howToMarkdown} Contents={HowToContents} idPrefix="howto-heading-" />
      <Button component="a" href="#howto-top" variant="outlined" className="howto-back-to-top">ページ先頭に戻る</Button>
    </section>
  )
}
