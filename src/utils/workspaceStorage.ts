/**
 * @file 作業フォルダの接続と、企業別書類の保存名の決定・書類一覧の取得を担当する。
 */
import { linkApplication } from '../data/applicationSelection'
import { findFile } from './jsonFiles'
import { isApplicationDocument } from './validateApplication'

type PermissionOptions = { mode: 'readwrite' }

export type WorkspaceDirectory = FileSystemDirectoryHandle & {
  queryPermission(options: PermissionOptions): Promise<PermissionState>
  requestPermission(options: PermissionOptions): Promise<PermissionState>
}

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (options: PermissionOptions) => Promise<WorkspaceDirectory>
}

export type DocumentCase = {
  applicationCaseId: string
  companyName: string
  jobTitle: string
  updatedAt: string
}

export type DocumentFileItem = {
  fileName: string
  label: string
  caseDetails?: DocumentCase
}

type ConnectedWorkspace = {
  status: 'connected'
  directory: WorkspaceDirectory
  files: DocumentFileItem[]
  rememberFailed?: boolean
}

export type WorkspaceConnection =
  | ConnectedWorkspace
  | { status: 'restoring' | 'empty' }
  | { status: 'permission'; directory: WorkspaceDirectory; denied?: boolean }
  | { status: 'unavailable'; name?: string }

const permissionOptions = { mode: 'readwrite' } as const
const handleKey = 'last-directory'
const storeName = 'handles'

/** ブラウザで作業フォルダの選択ダイアログを使えるか確認する。 */
export function isWorkspacePickerSupported() {
  return typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function'
}

/** 保存先を選ぶダイアログを開き、読み書きに使うフォルダハンドルを取得する。 */
export function pickWorkspaceDirectory() {
  const pickerWindow = window as DirectoryPickerWindow
  if (!pickerWindow.showDirectoryPicker) {
    throw new Error('保存先の選択に対応したChromeで開いてください。')
  }
  return pickerWindow.showDirectoryPicker(permissionOptions)
}

/** フォルダハンドル用のIndexedDBを開き、一つのトランザクションで指定の操作を実行する。 */
async function withHandleStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>(/** データベースが開いた結果を受け取る。 */ (resolve, reject) => {
    const request = indexedDB.open('career-docs-workspace', 1)
    request.onupgradeneeded = /** 初回起動時にフォルダハンドルを保存する領域を作る。 */ () => {
      request.result.createObjectStore(storeName)
    }
    request.onsuccess = /** 利用できる状態になったデータベースを返す。 */ () => resolve(request.result)
    request.onerror = /** データベースを開けなかった原因を伝える。 */ () => reject(request.error)
  })

  try {
    return await new Promise<T>(/** 依頼された操作を実行し、確定した結果を受け取る。 */ (resolve, reject) => {
      const transaction = db.transaction(storeName, mode)
      const request = run(transaction.objectStore(storeName))
      transaction.oncomplete = /** トランザクション確定後に操作結果を返す。 */ () => resolve(request.result)
      transaction.onabort = /** トランザクションが中断された原因を伝える。 */ () => reject(transaction.error ?? request.error)
    })
  } finally {
    db.close()
  }
}

/** 次回の起動時に再接続できるよう、選んだフォルダハンドルを記憶する。 */
export function rememberWorkspace(directory: WorkspaceDirectory) {
  return withHandleStore('readwrite', /** 最後に選んだフォルダを更新する。 */ (store) => store.put(directory, handleKey))
}

/** 前回のフォルダを読み出し、現在の権限と書類一覧を確認する。 */
export async function restoreWorkspace(): Promise<WorkspaceConnection> {
  try {
    const directory: WorkspaceDirectory | undefined = await withHandleStore('readonly', /** 最後に選んだフォルダを取り出す。 */ (store) => store.get(handleKey))
    return directory ? await connectRememberedWorkspace(directory) : { status: 'empty' }
  } catch {
    return { status: 'unavailable' }
  }
}

/** 記憶したフォルダの権限を確認し、利用者が再接続を選んだ場合は権限を要求する。 */
export async function connectRememberedWorkspace(
  directory: WorkspaceDirectory,
  requestPermission = false,
): Promise<WorkspaceConnection> {
  try {
    // requestPermission は再接続ボタンのイベントから直接呼ばれる。
    const permission = await (requestPermission
      ? directory.requestPermission(permissionOptions)
      : directory.queryPermission(permissionOptions))
    if (permission !== 'granted') {
      return { status: 'permission', directory, denied: requestPermission }
    }

    return { status: 'connected', directory, files: await listDocumentFiles(directory) }
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError')) {
      return { status: 'permission', directory, denied: requestPermission }
    }
    return { status: 'unavailable', name: directory.name }
  }
}

/** 入力された企業名や役職を、長さと禁止文字を考慮したファイル名の一部に整える。 */
function applicationFileNamePart(value: string, fallback: string) {
  const safeValue = value.trim().replace(/[<>:"/\\|?*]|\p{Cc}/gu, '-').replace(/^\.+|[. ]+$/g, '')
  // 日本語を含む場合も、2項目と連番を合わせてファイル名の長さの上限に収める。
  const bytes = new Uint8Array(110)
  const { written } = new TextEncoder().encodeInto(safeValue, bytes)
  return new TextDecoder().decode(bytes.subarray(0, written)).replace(/[. ]+$/g, '') || fallback
}

/** 新規保存時に企業名と役職から名前を作り、既存ファイルやフォルダと重複する場合は連番を付ける。 */
export async function availableApplicationFileName(directory: FileSystemDirectoryHandle, companyName: string, jobTitle: string) {
  const company = applicationFileNamePart(companyName, '企業名未入力')
  const role = applicationFileNamePart(jobTitle, '役職未入力')
  const name = `${company}_${role}`
  const stem = /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])\./i.test(name) ? `_${name}` : name

  for (let number = 1; ; number += 1) {
    const fileName = `${stem}${number === 1 ? '' : `_${number}`}.json`
    try {
      if (!await findFile(directory, fileName)) return fileName
    } catch (error) {
      // 同名のフォルダも使用済みとして扱う。
      if (!(error instanceof DOMException && error.name === 'TypeMismatchError')) throw error
    }
  }
}

/** 新旧の保存名に対応し、企業別書類のラベルと応募案件の情報を取得する。 */
export async function listDocumentFiles(
  directory: FileSystemDirectoryHandle,
): Promise<DocumentFileItem[]> {
  const items: DocumentFileItem[] = []

  for await (const entry of directory.values()) {
    if (entry.kind !== 'file') continue

    const legacyName =
      entry.name === 'application.json' ||
      /^application-[a-zA-Z0-9-]+\.json$/.test(entry.name)

    if (!legacyName && !/^.+_.+\.json$/.test(entry.name)) continue

    let label = `${entry.name}（読込不可）`
    let caseDetails: DocumentCase | undefined

    try {
      const file = await entry.getFile()
      const data: unknown = JSON.parse(await file.text())

      if (isApplicationDocument(data)) {
        label =
          `${data.companyName || '企業名未入力'}` +
          ` ／ ${data.jobTitle || '職種未入力'}` +
          ` ／ ${entry.name}`
        const { applicationCaseId, companyName, jobTitle, updatedAt } = await linkApplication(data)
        caseDetails = { applicationCaseId, companyName, jobTitle, updatedAt }
      }
    } catch {
      // 読めないファイルも一覧に残し、
      // 読込操作時にエラーを表示する。
    }

    // 新形式と同じ名前の付け方をした無関係なJSONは一覧に含めない。
    if (!legacyName && !caseDetails) continue
    items.push({
      fileName: entry.name,
      label,
      caseDetails,
    })
  }

  return items.sort(/** 表示ラベルの日本語順に並べる。 */ (a, b) => a.label.localeCompare(b.label, 'ja'))
}
