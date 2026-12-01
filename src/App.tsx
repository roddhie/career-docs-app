import { useEffect, useRef, useState } from 'react'
import type {
  ApplicationDocument,
  ProfileFile,
} from './types/documents'
import { createSampleApplication } from './data/createSampleApplication'
import { isApplicationDocument } from './utils/validateApplication'
import CareerPreview from './components/CareerPreview'
import { CareerLayoutEditor } from './components/CareerLayoutEditor'
import ResumePreview from './components/ResumePreview'
import ResumeEditor from './components/ResumeEditor'
import { CareerEditor } from './components/CareerEditor'
import { createApplicationFromProfile } from './data/createApplicationFromProfile'
import { isProfileFile } from './utils/validateProfileFile'
import { checkDocument, type DocumentCheckResult } from './utils/checkDocument'
import { checkResumeLayout } from './utils/resumeLayout'
import { savePhoto, loadPhoto } from './utils/photoStorage'
import { useResumePhoto } from './hooks/useResumePhoto'
import {
  DocumentManagementPanel,
  type DocumentFileItem,
} from './components/organisms/DocumentManagementPanel'
import { CommonProfilePanel } from './components/organisms/CommonProfilePanel'
import { ResumePhotoPanel } from './components/organisms/ResumePhotoPanel'
import { PreviewControls, type PreviewType } from './components/organisms/PreviewControls'
import type { EditorTab } from './components/molecules/EditorTabs'
import { DocumentWorkspaceTemplate } from './components/templates/DocumentWorkspaceTemplate'

type WritableFile = {
  write: (data: string | Blob) => Promise<void>
  close: () => Promise<void>
  abort: () => Promise<void>
}

type LocalFileHandle = {
  kind: 'file'
  name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<WritableFile>
}

type LocalDirectoryHandle = {
  kind: 'directory'
  name: string

  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<LocalDirectoryHandle>

  getFileHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<LocalFileHandle>

  removeEntry: (name: string) => Promise<void>

  values: () => AsyncIterableIterator<
    LocalFileHandle | LocalDirectoryHandle
  >
}

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (options: {
    mode: 'readwrite'
  }) => Promise<LocalDirectoryHandle>
}

async function listDocumentFiles(
  directory: LocalDirectoryHandle,
): Promise<DocumentFileItem[]> {
  const items: DocumentFileItem[] = []

  for await (const entry of directory.values()) {
    if (entry.kind !== 'file') continue

    const isDocumentFile =
      entry.name === 'application.json' ||
      /^application-[a-zA-Z0-9-]+\.json$/.test(entry.name)

    if (!isDocumentFile) continue

    let label = `${entry.name}（読込不可）`

    try {
      const file = await entry.getFile()
      const data: unknown = JSON.parse(await file.text())

      if (isApplicationDocument(data)) {
        label =
          `${data.companyName || '企業名未入力'}` +
          ` ／ ${data.jobTitle || '職種未入力'}` +
          ` ／ ${entry.name}`
      }
    } catch {
      // 読めないファイルも一覧に残し、
      // 読込操作時にエラーを表示する。
    }

    items.push({
      fileName: entry.name,
      label,
    })
  }

  return items.sort((a, b) => a.label.localeCompare(b.label, 'ja'))
}

function getErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'AbortError':
        return '操作をキャンセルしました。'
      case 'NotAllowedError':
        return 'フォルダへのアクセスが許可されていません。保存先を選び直してください。'
      case 'NotFoundError':
        return '対象のファイルが見つかりません。書類一覧を更新してください。'
    }
  }

  if (error instanceof SyntaxError) {
    return 'JSONの形式が正しくありません。入力内容は保持しています。'
  }

  return error instanceof Error
    ? error.message
    : '処理に失敗しました。もう一度お試しください。'
}

export default function App() {
  const [application, setApplication] =  useState<ApplicationDocument>(createSampleApplication)

  const [directory, setDirectory] =  useState<LocalDirectoryHandle | null>(null)

  const [previewType, setPreviewType] = useState<PreviewType>('career')

  const [activeTab, setActiveTab] = useState<EditorTab>('basic')

  const [documentFiles, setDocumentFiles] = useState<DocumentFileItem[]>([])

  // 現在編集中の書類の保存先。複製直後は未保存なのでnull。
  const [currentFileName, setCurrentFileName] = useState<string | null>(null)

  // 一覧で選択した「次に読み込む書類」。
  const [selectedFileName, setSelectedFileName] = useState('')

  const [message, setMessage] = useState('保存先を選択してください。')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(true)
  const operationRunning = useRef(false)

  const { photoUrl, photoError, photoLoading } = useResumePhoto(
    directory,
    application.profile.photoPath,
  )
  const hasPhotoPath = Boolean(application.profile.photoPath)
  const previewPhotoIssue = previewType === 'resume' && hasPhotoPath && !photoUrl
    ? photoError || '写真を読み込んでいます。表示されてから印刷してください。'
    : null

  const pickerWindow = window as DirectoryPickerWindow
  const supported = typeof pickerWindow.showDirectoryPicker === 'function'

  useEffect(() => {
    if (!dirty) return

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [dirty])

  async function runOperation(operation: () => Promise<void>) {
    if (operationRunning.current) return

    operationRunning.current = true
    setBusy(true)

    try {
      await operation()
    } catch (error) {
      setMessage(getErrorMessage(error))
    } finally {
      operationRunning.current = false
      setBusy(false)
    }
  }

    async function selectDirectory() {
    const picker = pickerWindow.showDirectoryPicker

    if (!picker) {
      setMessage('保存先の選択に対応したChromeで開いてください。')
      return
    }

    const selected = await picker.call(window, { mode: 'readwrite' })
    const files = await listDocumentFiles(selected)

    setDirectory(selected)
    setDocumentFiles(files)
    setSelectedFileName(files[0]?.fileName ?? '')

    // 別のフォルダを選んだので、
    // 現在の入力内容と保存済みファイルの対応を解除する。
    setCurrentFileName(null)
    setDirty(true)

    setMessage(
      `保存先「${selected.name}」を選択しました。` +
        '既存の書類は一覧から選んで「読み込む」を押してください。',
    )
  }

  async function refreshDocumentFiles() {
    if (!directory) return

    const files = await listDocumentFiles(directory)
    setDocumentFiles(files)

    setSelectedFileName((current) =>
      files.some((item) => item.fileName === current)
        ? current
        : files[0]?.fileName ?? '',
    )

    setMessage('書類一覧を更新しました。入力内容は変更していません。')
  }

  async function saveApplication() {
    if (!directory) return

    if (application.profile.photoPath) {
      await loadPhoto(directory, application.profile.photoPath)
    }

    // 外部から読み込んだIDに、パスとして使えない文字が
    // 含まれている場合は新しいIDを割り当てる。
    const documentId = /^[a-zA-Z0-9-]+$/.test(application.id)
      ? application.id
      : crypto.randomUUID()

    const targetFileName =
      currentFileName ?? `application-${documentId}.json`

    let exists = false

    try {
      await directory.getFileHandle(targetFileName)
      exists = true
    } catch (error) {
      if (
        !(error instanceof DOMException &&
          error.name === 'NotFoundError')
      ) {
        throw error
      }
    }

    if (
      exists &&
      !window.confirm(
        `${targetFileName}を現在の内容で上書きしますか？`,
      )
    ) {
      setMessage('保存をキャンセルしました。')
      return
    }

    const savedApplication: ApplicationDocument = {
      ...application,
      id: documentId,
      updatedAt: new Date().toISOString(),
    }

    const handle = await directory.getFileHandle(targetFileName, {
      create: true,
    })
    const writable = await handle.createWritable()

    try {
      await writable.write(JSON.stringify(savedApplication, null, 2))
      await writable.close()
    } catch (error) {
      try {
        await writable.abort()
      } catch {
        // 元の書き込みエラーを表示する。
      }
      throw error
    }

    setApplication(savedApplication)
    setCurrentFileName(targetFileName)
    setSelectedFileName(targetFileName)
    setDirty(false)

    // 保存に成功した後、一覧の更新だけが失敗した場合は
    // 保存失敗とは区別して案内する。
    try {
      const files = await listDocumentFiles(directory)
      setDocumentFiles(files)
      setMessage(`${targetFileName}を保存しました。`)
    } catch {
      setMessage(
        `${targetFileName}は保存済みです。` +
          '一覧の取得に失敗したため「一覧を更新」を押してください。',
      )
    }
  }

  async function selectPhoto(file: File) {
  if (!directory) {
    throw new Error('先にデータ保存フォルダを選択してください。')
  }

  const photoPath = await savePhoto(directory, file)

  setApplication((current) => ({
    ...current,
    profile: {
      ...current.profile,
      photoPath,
    },
  }))

  setDirty(true)
  setMessage(
    '写真を保存フォルダへコピーしました。' +
      '書類との対応を保存するため「編集中の書類を保存」を押してください。',
  )
}

function removePhoto() {
  editApplication((current) => ({
    ...current,
    profile: {
      ...current.profile,
      photoPath: null,
    },
  }))
}

  async function loadApplication() {
    if (!directory || !selectedFileName) return

    if (
      dirty &&
      !window.confirm(
        '未保存の入力内容を破棄して、選択した書類を読み込みますか？',
      )
    ) {
      setMessage('読込をキャンセルしました。')
      return
    }

    const handle = await directory.getFileHandle(selectedFileName)
    const file = await handle.getFile()
    const data: unknown = JSON.parse(await file.text())

    if (!isApplicationDocument(data)) {
      throw new Error(
        '対応していない書類データです。入力内容は保持しています。',
      )
    }

    setApplication(data)
    setCurrentFileName(selectedFileName)
    setDirty(false)
    setMessage(`${selectedFileName}を読み込みました。`)
  }

  async function deleteSelectedApplication() {
    if (!directory || !selectedFileName) return

    const selectedFile = documentFiles.find(
      (item) => item.fileName === selectedFileName,
    )
    if (!selectedFile) return

    const pendingChanges = dirty ? '未保存の入力内容も破棄されます。' : ''
    if (
      !window.confirm(
        `「${selectedFile.label}」を削除しますか？\n` +
          '削除後はサンプルの書類を表示します。' +
          pendingChanges,
      )
    ) {
      setMessage('削除をキャンセルしました。')
      return
    }

    await directory.getFileHandle(selectedFile.fileName)
    await directory.removeEntry(selectedFile.fileName)

    setDocumentFiles((files) =>
      files.filter((item) => item.fileName !== selectedFile.fileName),
    )
    setSelectedFileName('')
    setCurrentFileName(null)
    setApplication(createSampleApplication())
    setDirty(true)
    setActiveTab('basic')
    setPreviewType('career')
    setMessage(`${selectedFile.fileName}を削除しました。`)
  }

  function editApplication(
    update: (current: ApplicationDocument) => ApplicationDocument,
  ) {
    if (operationRunning.current) return

    setApplication(update)
    setDirty(true)
    setMessage('書類を変更しました。保存してください。')
  }

  function duplicateApplication() {
    if (operationRunning.current) return

    if (
      dirty &&
      !window.confirm(
        '現在の入力内容を複製します。' +
          '元の書類への未保存の変更は、元ファイルには保存されません。' +
          '続けますか？',
      )
    ) {
      return
    }

    const companyName = window.prompt('複製先の応募企業名を入力してください。')

    if (companyName === null) return

    if (!companyName.trim()) {
      setMessage('複製先の応募企業名を入力してください。')
      return
    }

    const now = new Date()
    const timestamp = now.toISOString()
    const documentDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-')

    const duplicated: ApplicationDocument = {
      ...structuredClone(application),
      id: crypto.randomUUID(),
      companyName: companyName.trim(),
      createdAt: timestamp,
      updatedAt: timestamp,
      documentDate,
      status: 'draft',
    }

    setApplication(duplicated)
    setCurrentFileName(null)
    setSelectedFileName('')
    setDirty(true)
    setActiveTab('basic')

    setMessage(
      '別企業用に複製しました。内容を確認して保存してください。' +
        '志望動機など、元の企業向けの文章もコピーされています。',
    )
  }

    async function saveCommonProfile() {
    if (!directory) return

    if (application.profile.photoPath) {
      await loadPhoto(directory, application.profile.photoPath)
    }

    const confirmed = window.confirm(
      '編集中の書類の氏名・住所・連絡先・学歴・職歴・資格などを、' +
        '共通プロフィールとして保存します。' +
        '既存のprofile.jsonがある場合は上書きします。よろしいですか？',
    )

    if (!confirmed) {
      setMessage('共通プロフィールの保存をキャンセルしました。')
      return
    }

    const profileFile: ProfileFile = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      profile: structuredClone(application.profile),
    }

    const handle = await directory.getFileHandle('profile.json', {
      create: true,
    })
    const writable = await handle.createWritable()

    try {
      await writable.write(JSON.stringify(profileFile, null, 2))
      await writable.close()
    } catch (error) {
      try {
        await writable.abort()
      } catch {
        // 元の書き込みエラーを表示する。
      }

      throw error
    }

    // 企業別書類を保存したわけではないため、
    // dirty（書類の未保存状態）は変更しない。
    setMessage(
      '共通プロフィールを保存しました。' +
        '企業別書類の保存状態は変更していません。',
    )
  }

  async function createFromCommonProfile() {
    if (!directory) return

    let profileFile: ProfileFile

    try {
      const handle = await directory.getFileHandle('profile.json')
      const file = await handle.getFile()
      const data: unknown = JSON.parse(await file.text())

      if (!isProfileFile(data)) {
        throw new Error(
          '共通プロフィールの形式が正しくありません。' +
            '現在の入力内容は保持しています。',
        )
      }

      profileFile = data
    } catch (error) {
      if (
        error instanceof DOMException &&
        error.name === 'NotFoundError'
      ) {
        throw new Error(
          'profile.jsonがありません。' +
            '先に「現在のプロフィールを共通用に保存」を押してください。',
            {cause: error}
        )
      }

      throw error
    }

    if (
      dirty &&
      !window.confirm(
        '未保存の入力内容を破棄して、新しい書類を作成しますか？' +
          '残したい内容がある場合は、キャンセルして先に書類を保存してください。',
      )
    ) {
      setMessage('新しい書類の作成をキャンセルしました。')
      return
    }

    const companyName = window.prompt('応募先企業名を入力してください。')

    if (companyName === null) {
      setMessage('新しい書類の作成をキャンセルしました。')
      return
    }

    if (!companyName.trim()) {
      setMessage('応募先企業名を入力してください。')
      return
    }

    const created = createApplicationFromProfile(
      profileFile.profile,
      companyName.trim(),
    )

    setApplication(created)
    setCurrentFileName(null)
    setSelectedFileName('')
    setDirty(true)
    setActiveTab('basic')

    setMessage(
      '共通プロフィールから新しい書類を作成しました。' +
        '応募職種・志望動機・職務経歴書を入力して保存してください。',
    )
  }

  const resumePreviewRef = useRef<HTMLElement>(null)
  const [resumeLayoutErrors, setResumeLayoutErrors] = useState<string[]>([])

  useEffect(() => {
    if (activeTab !== 'preview' || previewType !== 'resume') return

    let cancelled = false
    void document.fonts.ready.then(() => {
      if (!cancelled) {
        setResumeLayoutErrors(checkResumeLayout(application.resume, resumePreviewRef.current))
      }
    })
    return () => { cancelled = true }
  }, [activeTab, previewType, application, photoUrl])

  const documentCheck = checkDocument(application, previewType)
  if (previewType === 'resume') documentCheck.errors.push(...resumeLayoutErrors)

  function getPrintBlockingMessage(result?: DocumentCheckResult) {
    if (previewPhotoIssue !== null) {
      return '写真の読み込みが完了していません。基本情報タブで写真を確認してください。'
    }

    const check = result ?? checkDocument(application, previewType)
    const layoutErrors = !result && previewType === 'resume'
      ? checkResumeLayout(application.resume, resumePreviewRef.current)
      : []
    return check.errors.length > 0 || layoutErrors.length > 0
      ? '印刷前に、プレビューに表示されたエラーを修正してください。'
      : null
  }

  function printCurrentDocument() {
    if (operationRunning.current) return

    const blockingMessage = getPrintBlockingMessage()
    if (blockingMessage) {
      setMessage(blockingMessage)
      return
    }

    window.print()
  }

  return (
    <DocumentWorkspaceTemplate
      activeTab={activeTab}
      onTabChange={setActiveTab}
      busy={busy}
      directoryPickerSupported={supported}
      statusMessage={busy ? '処理中です…' : message}
      documentManagement={
        <DocumentManagementPanel
          supported={supported}
          busy={busy}
          dirty={dirty}
          directoryName={directory?.name ?? null}
          companyName={application.companyName}
          currentFileName={currentFileName}
          selectedFileName={selectedFileName}
          documentFiles={documentFiles}
          onSelectDirectory={() => void runOperation(selectDirectory)}
          onSave={() => void runOperation(saveApplication)}
          onDuplicate={duplicateApplication}
          onSelectFile={setSelectedFileName}
          onLoad={() => void runOperation(loadApplication)}
          onDelete={() => void runOperation(deleteSelectedApplication)}
          onRefresh={() => void runOperation(refreshDocumentFiles)}
        />
      }
      tabPanels={{
        basic: (
          <>
            <CommonProfilePanel
              hasDirectory={directory !== null}
              busy={busy}
              onSave={() => void runOperation(saveCommonProfile)}
              onCreate={() => void runOperation(createFromCommonProfile)}
            />

            <ResumeEditor
              application={application}
              disabled={busy}
              section="basic"
              onChange={editApplication}
            />

            <ResumePhotoPanel
              hasDirectory={directory !== null}
              hasPhotoPath={hasPhotoPath}
              photoUrl={photoUrl}
              photoLoading={photoLoading}
              photoError={photoError}
              busy={busy}
              onSelectPhoto={(file) => void runOperation(() => selectPhoto(file))}
              onRemovePhoto={removePhoto}
            />
          </>
        ),
        resume: (
          <ResumeEditor
            application={application}
            disabled={busy}
            section="resume"
            onChange={editApplication}
          />
        ),
        career: (
          <>
            <CareerEditor
              application={application}
              disabled={busy}
              onChange={editApplication}
            />

            <CareerLayoutEditor
              application={application}
              disabled={busy}
              onChange={editApplication}
            />
          </>
        ),
        preview: (
          <PreviewControls
            previewType={previewType}
            companyName={application.companyName}
            documentCheck={documentCheck}
            photoIssue={previewPhotoIssue}
            busy={busy}
            dirty={dirty}
            canPrint={!busy && !getPrintBlockingMessage(documentCheck)}
            onPreviewTypeChange={setPreviewType}
            onPrint={printCurrentDocument}
          />
        ),
      }}
      previewDocument={
        previewType === 'career' ? (
          <CareerPreview
            fullName={application.profile.fullName}
            documentDate={application.documentDate}
            content={application.careerHistory}
            layout={application.layout}
          />
        ) : (
          <ResumePreview
            ref={resumePreviewRef}
            profile={application.profile}
            content={application.resume}
            documentDate={application.documentDate}
            photoUrl={photoUrl}
          />
        )
      }
    />
  )
}
