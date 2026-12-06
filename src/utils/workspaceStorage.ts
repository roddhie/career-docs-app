/**
 * @file 作業フォルダの選択・記憶・再接続と、書類一覧や比較画面に必要な案件情報の取得を担当する。
 */
import { linkApplication } from '../data/applicationSelection'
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

/** 企業別書類の表示用ラベルと、応募案件のID・企業名・職種を取得する。 */
export async function listDocumentFiles(
  directory: FileSystemDirectoryHandle,
): Promise<DocumentFileItem[]> {
  const items: DocumentFileItem[] = []

  for await (const entry of directory.values()) {
    if (entry.kind !== 'file') continue

    const isDocumentFile =
      entry.name === 'application.json' ||
      /^application-[a-zA-Z0-9-]+\.json$/.test(entry.name)

    if (!isDocumentFile) continue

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

    items.push({
      fileName: entry.name,
      label,
      caseDetails,
    })
  }

  return items.sort(/** 表示ラベルの日本語順に並べる。 */ (a, b) => a.label.localeCompare(b.label, 'ja'))
}
