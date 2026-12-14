/** @file Markdownの見出しと同じ構文木から目次を組み立て、ページ内リンクを本文のIDに結び付ける。 */
import type { Element, ElementContent, Properties, Root } from 'hast'

type Options = { idPrefix: string; includeContents: boolean }
type ContentsEntry = { id: string; label: string; level: 'h2' | 'h3' }

/** 文字列HTMLを経由せず、react-markdownが変換できる要素ノードを組み立てる。 */
function element(tagName: string, children: ElementContent[], properties: Properties = {}): Element {
  return { type: 'element', tagName, properties, children }
}

/** 要素だけを原稿の順序で巡回し、コードブロックのテキストや生HTMLは要素として扱わない。 */
function walkElements(parent: Root | Element, visit: (node: Element) => void) {
  for (const child of parent.children) {
    if (child.type !== 'element') continue
    visit(child)
    walkElements(child, visit)
  }
}

/** 強調やインラインコードの内側までたどり、目次に表示する見出しのテキストを取り出す。 */
function headingText(node: ElementContent): string {
  if (node.type === 'text') return node.value
  if (node.type !== 'element') return ''
  if (node.tagName === 'img' && typeof node.properties.alt === 'string') return node.properties.alt
  return node.children.map(headingText).join('')
}

/** h2を章、直後のh3を章の子リストとして順に配置する。 */
function buildContents(entries: ContentsEntry[]) {
  const list = element('ul', [])
  let chapter: Element | undefined
  let sections: Element | undefined

  for (const { id, label, level } of entries) {
    const link = element('a', [{ type: 'text', value: label }], {
      href: `#${encodeURIComponent(id)}`, dataMarkdownContents: true,
    })
    const item = element('li', [link])
    if (level === 'h2') {
      list.children.push(item)
      chapter = item
      sections = undefined
    } else if (chapter) {
      if (!sections) {
        sections = element('ul', [])
        chapter.children.push(sections)
      }
      sections.children.push(item)
    } else {
      list.children.push(item)
    }
  }
  return element('nav', [list], { ariaLabel: 'このページの目次' })
}

/** 日本語を含むリンクを、GitHubと同じ形式で生成された元の見出しIDに照合する。 */
function readFragment(href: string) {
  try {
    return decodeURIComponent(href.slice(1))
  } catch {
    return href.slice(1)
  }
}

/** rehype-slugの採番を再利用し、画面内でIDが衝突しないよう接頭辞を付ける。 */
export function rehypeMarkdownPage({ idPrefix, includeContents }: Options) {
  return /** 本文・原稿内リンク・目次に同じIDを使い、Reactの状態を更新せずに構文木を組み替える。 */ (tree: Root) => {
    const entries: ContentsEntry[] = []
    const ids = new Map<string, string>()
    walkElements(tree, /** 見出しのIDを一度だけ変換し、h2とh3を目次に追加する。 */ (node) => {
      if (!/^h[1-6]$/.test(node.tagName) || typeof node.properties.id !== 'string') return
      const sourceId = node.properties.id
      const id = `${idPrefix}${sourceId}`
      ids.set(sourceId, id)
      node.properties.id = id
      const label = headingText(node).trim()
      if (label && (node.tagName === 'h2' || node.tagName === 'h3')) {
        entries.push({ id, label, level: node.tagName })
      }
    })

    walkElements(tree, /** 原稿で使うGitHub形式のアンカーを、画面で生成した見出しIDに付け替える。 */ (node) => {
      const { href } = node.properties
      if (node.tagName !== 'a' || typeof href !== 'string' || !href.startsWith('#')) return
      const id = ids.get(readFragment(href))
      if (id) node.properties.href = `#${encodeURIComponent(id)}`
    })

    const body = tree.children.filter(/** 本文の要素とテキストをarticleにまとめる。 */ (child) => child.type !== 'doctype')
    tree.children = [
      ...(includeContents && entries.length ? [buildContents(entries)] : []),
      element('article', body, { className: ['markdown-content'] }),
    ]
  }
}
