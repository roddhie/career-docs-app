/** @file Markdownを解析してMUIの表示部品に変換し、目次を任意のレイアウトに渡す。 */
import { useId, useSyncExternalStore, type ComponentPropsWithoutRef, type ComponentType, type ReactNode } from 'react'
import Divider from '@mui/material/Divider'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import Markdown, { type Components, type ExtraProps } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeSlug from 'rehype-slug'
import rehypeAutolinkHeadings from 'rehype-autolink-headings'
import { rehypeMarkdownPage } from '../../utils/rehypeMarkdownPage'
import './MarkdownViewer.css'

type Props = {
  markdown: string
  idPrefix?: string
  Contents?: ComponentType<{ children?: ReactNode }>
}

const headingVariants = { h1: 'h4', h2: 'h5', h3: 'h6', h4: 'subtitle1', h5: 'subtitle1', h6: 'subtitle2' } as const

/** Markdownの見出しレベルを維持し、アンカーからフォーカスできるTypographyに変換する。 */
function MarkdownHeading({ id, children, node }: ComponentPropsWithoutRef<'h2'> & ExtraProps) {
  const heading = (node?.tagName ?? 'h2') as keyof typeof headingVariants
  return <Typography component={heading} variant={headingVariants[heading]} id={id} tabIndex={-1}>{children}</Typography>
}

/** Markdownの段落をアプリの本文用の文字スタイルで表示する。 */
function MarkdownParagraph({ children }: { children?: ReactNode }) {
  return <Typography component="p" variant="body1">{children}</Typography>
}

/** 目次リンクがブラウザのアンカー移動や戻る・進むを検知できるようにする。 */
function subscribeToFragment(notify: () => void) {
  window.addEventListener('hashchange', notify)
  return /** ビューアが閉じられたら不要になったイベント登録を解除する。 */ () => window.removeEventListener('hashchange', notify)
}

/** 目次の現在位置をURLから判定し、アプリの画面選択とは独立して表示する。 */
function MarkdownContentsLink({ href, children }: ComponentPropsWithoutRef<'a'>) {
  const current = useSyncExternalStore(
    subscribeToFragment,
    /** ブラウザで選択された見出しがこのリンクの移動先か判定する。 */ () => window.location.hash === href,
    /** ブラウザがない環境では選択済みの見出しを表示しない。 */ () => false,
  )
  return <Link href={href} aria-current={current ? 'location' : undefined}>{children}</Link>
}

/** MarkdownのリンクをMUI Linkに渡し、構文木から追加した目次リンクには現在位置を表示する。 */
function MarkdownLink({ href, id, title, className, 'aria-label': label, 'aria-describedby': describedBy, children, node }: ComponentPropsWithoutRef<'a'> & ExtraProps) {
  if (node?.properties.dataMarkdownContents) return <MarkdownContentsLink href={href}>{children}</MarkdownContentsLink>
  return <Link href={href} id={id} title={title} className={className} aria-label={label} aria-describedby={describedBy}>{children}</Link>
}

/** 引用をblockquoteとして保持し、本文と区別できる枠を付ける。 */
function MarkdownQuote({ children }: { children?: ReactNode }) {
  return <Paper component="blockquote" variant="outlined" className="markdown-quote">{children}</Paper>
}

/** 横長の表を、キーボードでも横スクロールできる領域に入れる。 */
function MarkdownTable({ children }: { children?: ReactNode }) {
  return (
    <TableContainer className="markdown-table" role="region" aria-label="表（横スクロール対応）" tabIndex={0}>
      <Table size="small">{children}</Table>
    </TableContainer>
  )
}

/** GFM表の見出しセルと本文セルを区別し、列の揃え方を保持する。 */
function MarkdownCell({ children, align, node }: ComponentPropsWithoutRef<'td'> & ExtraProps) {
  const header = node?.tagName === 'th'
  const alignment = align === 'left' || align === 'center' || align === 'right' ? align : undefined
  return <TableCell component={header ? 'th' : 'td'} scope={header ? 'col' : undefined} align={alignment}>{children}</TableCell>
}

/** 表のグループと行を、MUIの対応する要素へ置き換える。 */
function MarkdownTablePart({ children, node }: { children?: ReactNode } & ExtraProps) {
  if (node?.tagName === 'thead') return <TableHead>{children}</TableHead>
  if (node?.tagName === 'tbody') return <TableBody>{children}</TableBody>
  return <TableRow>{children}</TableRow>
}

/** Markdownの水平線をテーマに沿った区切り線で表示する。 */
function MarkdownDivider() {
  return <Divider />
}

const markdownComponents: Components = {
  h1: MarkdownHeading, h2: MarkdownHeading, h3: MarkdownHeading,
  h4: MarkdownHeading, h5: MarkdownHeading, h6: MarkdownHeading,
  p: MarkdownParagraph, a: MarkdownLink, blockquote: MarkdownQuote, hr: MarkdownDivider,
  table: MarkdownTable, thead: MarkdownTablePart, tbody: MarkdownTablePart, tr: MarkdownTablePart, th: MarkdownCell, td: MarkdownCell,
}

/** 渡された文字列を一度解析して本文と目次を表示し、Markdown内の生HTMLは無視する。 */
export function MarkdownViewer({ markdown, idPrefix, Contents }: Props) {
  const instanceId = useId()
  return (
    <div className="markdown-viewer">
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          rehypeSlug,
          [rehypeMarkdownPage, { idPrefix: idPrefix ?? `markdown-${instanceId}-`, includeContents: Boolean(Contents) }],
          [rehypeAutolinkHeadings, {
            test: ['h2', 'h3', 'h4', 'h5', 'h6'],
            behavior: 'append',
            properties: { className: ['markdown-heading-link'], ariaLabel: 'この見出しへのリンク' },
            content: { type: 'text', value: '#' },
          }],
        ]}
        components={Contents ? { ...markdownComponents, nav: Contents } : markdownComponents}
      >
        {markdown}
      </Markdown>
    </div>
  )
}
