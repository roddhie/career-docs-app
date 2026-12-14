/** @file ビルドに含まれる操作ガイドを読み込み、画面幅に合わせて本文と目次を配置する。 */
import type { ReactNode } from 'react'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import guideMarkdown from '../../../docs/Guide.md?raw'
import { MarkdownViewer } from '../molecules/MarkdownViewer'
import './GuidePage.css'

/** 広い画面では右側に目次を表示し、狭い画面ではキーボード操作可能な折りたたみを使う。 */
function GuideContents({ children }: { children?: ReactNode }) {
  const wide = useMediaQuery('(min-width: 1150px)', { noSsr: true })
  return (
    <Paper component="nav" variant="outlined" className="guide-contents" aria-label="このページの目次">
      {wide ? (
        <>
          <Typography component="p" className="guide-contents-title">目次</Typography>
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

/** Guideの原稿を共通ビューアに渡し、読み終えた後にページの先頭へ戻るリンクを表示する。 */
export function GuidePage() {
  return (
    <section id="guide-top" className="guide-page" tabIndex={-1}>
      <MarkdownViewer markdown={guideMarkdown} Contents={GuideContents} idPrefix="guide-heading-" />
      <Button component="a" href="#guide-top" variant="outlined" className="guide-back-to-top">ページ先頭に戻る</Button>
    </section>
  )
}
