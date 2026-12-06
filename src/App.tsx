import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Button from '@mui/material/Button'
import type {
  ApplicationDocument,
  CareerEntry,
  CareerHistoryContent,
  PersonalProfile,
  ProfileFile,
} from './types/documents'
import { isApplicationDocument } from './utils/validateApplication'
import CareerPreview from './components/CareerPreview'
import { CareerLayoutEditor } from './components/CareerLayoutEditor'
import ResumePreview from './components/ResumePreview'
import ResumeEditor from './components/ResumeEditor'
import { CareerEditor, CareerContentEditor, type CareerImportRequest } from './components/CareerEditor'
import { createApplicationFromProfile, getProfileDocumentContent } from './data/createApplicationFromProfile'
import { getResumeContent } from './data/documentLayout'
import { isProfileFile } from './utils/validateProfileFile'
import { checkDocument, type DocumentCheckResult } from './utils/checkDocument'
import { checkResumeLayout } from './utils/resumeLayout'
import { savePhoto, loadPhoto } from './utils/photoStorage'
import { useResumePhoto } from './hooks/useResumePhoto'
import { useWorkspace } from './hooks/useWorkspace'
import { listDocumentFiles } from './utils/workspaceStorage'
import { DocumentManagementPanel } from './components/organisms/DocumentManagementPanel'
import { CommonProfilePanel } from './components/organisms/CommonProfilePanel'
import { CreateApplicationDialog } from './components/organisms/CreateApplicationDialog'
import { ImportFromProfileDialog } from './components/organisms/ImportFromProfileDialog'
import { ResumePhotoPanel } from './components/organisms/ResumePhotoPanel'
import { PreviewControls } from './components/organisms/PreviewControls'
import type { WorkspaceScreen } from './components/organisms/WorkspaceSidebar'
import { WorkspaceHome } from './components/organisms/WorkspaceHome'
import { WorkspaceFolderStatus } from './components/organisms/WorkspaceFolderStatus'
import { DocumentWorkspaceTemplate } from './components/templates/DocumentWorkspaceTemplate'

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

function emptyCommonProfile(): PersonalProfile {
  return {
    fullName: '',
    fullNameKana: '',
    birthDate: '',
    gender: '',
    phone: '',
    email: '',
    currentAddress: { postalCode: '', address: '', addressKana: '' },
    contactAddress: { postalCode: '', address: '', addressKana: '' },
    useCurrentAddressForContact: true,
    education: [],
    employment: [],
    qualifications: [],
    photoPath: null,
  }
}

async function writeJson(directory: FileSystemDirectoryHandle, fileName: string, data: object) {
  const handle = await directory.getFileHandle(fileName, { create: true })
  const writable = await handle.createWritable()

  try {
    await writable.write(JSON.stringify(data, null, 2))
    await writable.close()
  } catch (error) {
    try {
      await writable.abort()
    } catch {
      // 元の書き込みエラーを表示する。
    }
    throw error
  }
}

async function readCommonProfile(directory: FileSystemDirectoryHandle): Promise<ProfileFile | null> {
  let handle: FileSystemFileHandle
  try {
    handle = await directory.getFileHandle('profile.json')
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return null
    throw error
  }

  const file = await handle.getFile()
  const data: unknown = JSON.parse(await file.text())
  if (!isProfileFile(data)) {
    throw new Error('共通プロフィールの形式が正しくありません。入力内容は保持しています。')
  }
  return data
}

export default function App() {
  const [application, setApplication] = useState(() => createApplicationFromProfile(emptyCommonProfile(), ''))
  const [hasApplication, setHasApplication] = useState(false)
  const [editingCommon, setEditingCommon] = useState(true)
  const [commonProfile, setCommonProfile] = useState(emptyCommonProfile)
  const [commonCareerHistory, setCommonCareerHistory] = useState<CareerHistoryContent>({
    summary: '', skills: [], careers: [], selfPromotion: '',
  })
  const [commonDirty, setCommonDirty] = useState(false)
  const [commonProfileLoaded, setCommonProfileLoaded] = useState(false)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [profileImport, setProfileImport] = useState<{
    request: CareerImportRequest
    careers: CareerEntry[]
  } | null>(null)

  const { supported, connection, directory, selectWorkspace, reconnectWorkspace, updateDocumentFiles } = useWorkspace()
  const documentFiles = connection.status === 'connected' ? connection.files : []

  const [screen, setScreen] = useState<WorkspaceScreen>('home')
  const previewType = screen === 'resumePreview' ? 'resume' : screen === 'careerPreview' ? 'career' : null

  // 現在編集中の書類の保存先。複製直後は未保存なのでnull。
  const [currentFileName, setCurrentFileName] = useState<string | null>(null)

  // 一覧で選択した「次に読み込む書類」。
  const [selectedName, setSelectedFileName] = useState('')
  const selectedFileName = documentFiles.some((item) => item.fileName === selectedName) ? selectedName : ''

  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const operationRunning = useRef(false)

  const editingProfile = editingCommon || !hasApplication ? commonProfile : application.profile
  const { photoUrl, photoError, photoLoading } = useResumePhoto(directory, editingProfile.photoPath)
  const hasPhotoPath = Boolean(editingProfile.photoPath)
  const previewPhotoIssue = previewType === 'resume' && hasPhotoPath && !photoUrl
    ? photoError || '写真を読み込んでいます。表示されてから印刷してください。'
    : null

  useEffect(() => {
    if (!dirty && !commonDirty) return

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [dirty, commonDirty])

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

  function switchFolderEditors() {
    if ((dirty || commonDirty) && !window.confirm(
      '現在のフォルダでの未保存の変更を破棄して、別の保存フォルダに切り替えますか？',
    )) return false

    setSelectedFileName('')
    setCurrentFileName(null)
    setApplication(createApplicationFromProfile(emptyCommonProfile(), ''))
    setHasApplication(false)
    setEditingCommon(true)
    setDirty(false)
    setCommonProfile(emptyCommonProfile())
    setCommonCareerHistory({ summary: '', skills: [], careers: [], selfPromotion: '' })
    setCommonDirty(false)
    setCommonProfileLoaded(false)
    setCreateDialogOpen(false)
    setProfileImport(null)
    return true
  }

  async function selectDirectory() {
    const connected = await selectWorkspace(switchFolderEditors)
    setMessage(connected ? '' : 'フォルダの切り替えをキャンセルしました。')
  }

  async function refreshDocumentFiles() {
    if (!directory) return

    const files = await listDocumentFiles(directory)
    updateDocumentFiles(() => files)

    setSelectedFileName((current) =>
      files.some((item) => item.fileName === current)
        ? current
        : '',
    )

    setMessage('書類一覧を更新しました。入力内容は変更していません。')
  }

  async function saveApplication() {
    if (!directory || !hasApplication) return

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

    await writeJson(directory, targetFileName, savedApplication)

    setApplication(savedApplication)
    setCurrentFileName(targetFileName)
    if (!selectedFileName) setSelectedFileName(targetFileName)
    setDirty(false)

    // 保存に成功した後、一覧の更新だけが失敗した場合は
    // 保存失敗とは区別して案内する。
    try {
      const files = await listDocumentFiles(directory)
      updateDocumentFiles(() => files)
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
    updateEditingProfile({ photoPath })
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
    setHasApplication(true)
    setEditingCommon(false)
    setScreen('basic')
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

    const deletingCurrent = selectedFileName === currentFileName
    const editorNotice = deletingCurrent
      ? '\n編集中の書類を閉じます。' + (dirty ? '未保存の入力内容も破棄されます。' : '')
      : ''
    if (
      !window.confirm(
        `「${selectedFile.label}」を削除しますか？` + editorNotice,
      )
    ) {
      setMessage('削除をキャンセルしました。')
      return
    }

    await directory.getFileHandle(selectedFile.fileName)
    await directory.removeEntry(selectedFile.fileName)

    updateDocumentFiles((files) =>
      files.filter((item) => item.fileName !== selectedFile.fileName),
    )
    setSelectedFileName('')
    if (deletingCurrent) {
      setCurrentFileName(null)
      setApplication(createApplicationFromProfile(emptyCommonProfile(), ''))
      setHasApplication(false)
      setEditingCommon(true)
      setDirty(false)
    }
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

  function updateEditingProfile(patch: Partial<PersonalProfile>) {
    if (editingCommon) {
      setCommonProfile((current) => ({ ...current, ...patch }))
      setCommonDirty(true)
      setMessage('共通プロフィールを変更しました。保存してください。')
    } else {
      setApplication((current) => ({ ...current, profile: { ...current.profile, ...patch } }))
      setDirty(true)
      setMessage('書類を変更しました。保存してください。')
    }
  }

  function duplicateApplication() {
    if (operationRunning.current || !hasApplication) return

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
    setEditingCommon(false)
    setScreen('basic')

    setMessage(
      '別企業用に複製しました。内容を確認して保存してください。' +
        '志望動機など、元の企業向けの文章もコピーされています。',
    )
  }


  async function saveCommonProfile() {
    if (!directory || !editingCommon) return

    if (commonProfile.photoPath) {
      await loadPhoto(directory, commonProfile.photoPath)
    }

    try {
      await directory.getFileHandle('profile.json')
      if (!window.confirm('profile.jsonを現在の共通プロフィールで上書きしますか？')) {
        setMessage('共通プロフィールの保存をキャンセルしました。')
        return
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error
    }

    const profileFile: ProfileFile = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      profile: commonProfile,
      careers: commonCareerHistory.careers,
      summary: commonCareerHistory.summary,
      skills: commonCareerHistory.skills,
    }
    await writeJson(directory, 'profile.json', profileFile)
    setCommonProfileLoaded(true)
    setCommonDirty(false)
    setMessage('共通プロフィールをprofile.jsonに保存しました。')
  }

  async function loadCommonProfile() {
    if (!directory) return

    const data = await readCommonProfile(directory)
    if (!data) {
      throw new Error('profile.jsonがありません。入力した内容は「共通プロフィールを保存」で登録できます。')
    }

    if (commonDirty && !window.confirm('共通プロフィールの未保存の入力内容を破棄して読み込みますか？')) {
      setMessage('共通プロフィールの読み込みをキャンセルしました。')
      return
    }

    applyCommonProfile(data)
    setMessage('共通プロフィールをprofile.jsonから読み込みました。')
  }

  function applyCommonProfile(data: ProfileFile) {
    setCommonProfile(data.profile)
    setCommonCareerHistory({
      careers: data.careers ?? [],
      summary: data.summary ?? '',
      skills: data.skills ?? [],
      selfPromotion: '',
    })
    setCommonProfileLoaded(true)
    setCommonDirty(false)
  }

  function editCommonCareerHistory(update: (current: CareerHistoryContent) => CareerHistoryContent) {
    setCommonCareerHistory(update)
    setCommonDirty(true)
    setMessage('共通プロフィールを変更しました。保存してください。')
  }

  function createFromCommonProfile(companyName: string, careers: CareerEntry[]) {
    if (
      dirty &&
      !window.confirm(
        '企業別書類の未保存の入力内容を破棄して、新しい書類を作成しますか？' +
          '残したい内容がある場合は、キャンセルして先に書類を保存してください。',
      )
    ) {
      return
    }

    const { summary, skills } = commonCareerHistory
    setApplication(createApplicationFromProfile(commonProfile, companyName, { summary, skills, careers }))
    setHasApplication(true)
    setCurrentFileName(null)
    setSelectedFileName('')
    setDirty(true)
    setEditingCommon(false)
    setCreateDialogOpen(false)
    setScreen('basic')
    setMessage('共通プロフィールから新しい書類を作成しました。内容を確認して保存してください。')
  }

  async function openProfileImport(request: CareerImportRequest) {
    const careers = directory && !commonDirty && !commonProfileLoaded
      ? (await readCommonProfile(directory))?.careers ?? []
      : commonCareerHistory.careers
    setProfileImport({ request, careers })
  }

  const previewContent = useMemo(
    () => editingCommon ? getProfileDocumentContent(commonProfile, commonCareerHistory) : {
      ...application,
      resume: getResumeContent(application),
    },
    [editingCommon, commonProfile, commonCareerHistory, application],
  )
  const resumePreviewRef = useRef<HTMLElement>(null)
  const [resumeLayoutErrors, setResumeLayoutErrors] = useState<string[]>([])

  useEffect(() => {
    if (previewType !== 'resume' || (!editingCommon && !hasApplication)) return

    let cancelled = false
    void document.fonts.ready.then(() => {
      if (!cancelled) {
        setResumeLayoutErrors(checkResumeLayout(previewContent.resume, resumePreviewRef.current))
      }
    })
    return () => { cancelled = true }
  }, [previewType, editingCommon, hasApplication, previewContent, photoUrl])

  const documentCheck = previewType ? checkDocument(previewContent, previewType) : null
  if (previewType === 'resume') documentCheck?.errors.push(...resumeLayoutErrors)

  function getPrintBlockingMessage(result?: DocumentCheckResult) {
    if (!previewType) return null
    if (previewPhotoIssue !== null) {
      return '写真の読み込みが完了していません。「基本情報」で写真を確認してください。'
    }

    const check = result ?? checkDocument(previewContent, previewType)
    const layoutErrors = !result && previewType === 'resume'
      ? checkResumeLayout(previewContent.resume, resumePreviewRef.current)
      : []
    return check.errors.length > 0 || layoutErrors.length > 0
      ? '印刷前に、プレビューに表示されたエラーを修正してください。'
      : null
  }

  function printCurrentDocument() {
    if (operationRunning.current || !previewType || (!editingCommon && !hasApplication)) return

    const blockingMessage = getPrintBlockingMessage()
    if (blockingMessage) {
      setMessage(blockingMessage)
      return
    }

    window.print()
  }


  function navigate(target: WorkspaceScreen) {
    if (target === 'layout' && hasApplication) setEditingCommon(false)
    setMessage('')
    setScreen(target)
  }

  async function openCreateApplication() {
    if (!directory) {
      navigate('folder')
      setMessage('作業フォルダを接続してから、Homeで新規作成を選んでください。')
      return
    }

    if (!commonProfileLoaded && !commonDirty) {
      const stored = await readCommonProfile(directory)
      if (stored) applyCommonProfile(stored)
    }
    setCreateDialogOpen(true)
  }

  const targetLabel = editingCommon
    ? '共通プロフィール'
    : hasApplication ? application.companyName || '企業名未入力' : '書類未選択'
  const hasEditingTarget = editingCommon || hasApplication
  const saveButton = (
    <Button type="button" variant="contained" disabled={busy || !directory} onClick={() => void runOperation(saveApplication)}>
      編集中の書類を保存
    </Button>
  )
  const homeGuide = (
    <>
      <p>企業別書類を新規作成するか、保存済み書類を開いてください。</p>
      <Button type="button" variant="outlined" onClick={() => navigate('home')}>Homeへ</Button>
    </>
  )

  const editingControls = (
    <>
      <div className="workspace-toolbar">
        <p>編集中：{targetLabel}</p>
        <div className="actions" role="group" aria-label="編集対象">
          <Button
            type="button"
            variant={editingCommon ? 'contained' : 'outlined'}
            aria-pressed={editingCommon}
            disabled={busy}
            onClick={() => { setEditingCommon(true); setMessage('') }}
          >
            共通プロフィール
          </Button>
          <Button
            type="button"
            variant={!editingCommon ? 'contained' : 'outlined'}
            aria-pressed={!editingCommon}
            disabled={busy}
            onClick={() => { setEditingCommon(false); setMessage('') }}
          >
            企業別書類
          </Button>
        </div>
      </div>
      {editingCommon ? (
        <div className="workspace-profile-controls">
          <CommonProfilePanel
            hasDirectory={directory !== null}
            busy={busy}
            dirty={commonDirty}
            onLoad={() => void runOperation(loadCommonProfile)}
            onSave={() => void runOperation(saveCommonProfile)}
            onCreate={() => void runOperation(openCreateApplication)}
          />
        </div>
      ) : hasApplication && (
        <div className="workspace-profile-controls actions">
          {saveButton}
          <Button type="button" variant="outlined" disabled={busy} onClick={() => navigate('documents')}>
            書類の管理
          </Button>
          {dirty && <span>未保存の変更があります</span>}
        </div>
      )}
    </>
  )

  const resumeEditorProps = {
    profile: editingProfile,
    disabled: busy,
    onProfileChange: updateEditingProfile,
    document: editingCommon ? undefined : { application, onChange: editApplication },
  }

  let content: ReactNode
  let previewDocument: ReactNode

  switch (screen) {
    case 'home':
      content = (
        <WorkspaceHome
          connection={connection}
          busy={busy}
          onEditProfile={() => { setEditingCommon(true); navigate('basic') }}
          onCreate={() => void runOperation(openCreateApplication)}
          onOpen={() => navigate(directory ? 'documents' : 'folder')}
          onFolderSettings={() => navigate('folder')}
        />
      )
      break
    case 'folder':
      content = (
        <fieldset>
          <legend>作業フォルダ</legend>
          <WorkspaceFolderStatus connection={connection} />
          {!supported && <p role="alert">フォルダ選択に対応したChromeでローカルURLを開いてください。</p>}
          {connection.status === 'connected' && connection.rememberFailed && (
            <p role="alert">ブラウザへの記憶に失敗したため、次回は保存先を確認してください。</p>
          )}
          <div className="actions">
            <Button type="button" variant="contained" disabled={busy || !supported} onClick={() => void runOperation(selectDirectory)}>
              {directory ? '作業フォルダを変更' : '作業フォルダを選択'}
            </Button>
            {connection.status === 'permission' && (
              <Button type="button" variant="contained" disabled={busy} onClick={() => void runOperation(async () => {
                setMessage('')
                await reconnectWorkspace()
              })}>
                前回のフォルダに再接続
              </Button>
            )}
          </div>
        </fieldset>
      )
      break
    case 'documents':
      content = (
        <DocumentManagementPanel
          busy={busy}
          dirty={dirty}
          hasApplication={hasApplication}
          hasDirectory={directory !== null}
          companyName={application.companyName}
          currentFileName={currentFileName}
          selectedFileName={selectedFileName}
          documentFiles={documentFiles}
          onSave={() => void runOperation(saveApplication)}
          onDuplicate={duplicateApplication}
          onSelectFile={setSelectedFileName}
          onLoad={() => void runOperation(loadApplication)}
          onDelete={() => void runOperation(deleteSelectedApplication)}
          onRefresh={() => void runOperation(refreshDocumentFiles)}
        />
      )
      break
    case 'layout':
      content = hasApplication ? (
        <>
          <div className="workspace-toolbar">
            <p>設定対象：{application.companyName || '企業名未入力'}</p>
            {saveButton}
          </div>
          <CareerLayoutEditor application={application} disabled={busy} onChange={editApplication} />
        </>
      ) : homeGuide
      break
    case 'resumePreview':
    case 'careerPreview':
      content = (
        <>
          {editingControls}
          {hasEditingTarget && previewType && documentCheck ? (
            <PreviewControls
              previewType={previewType}
              targetLabel={targetLabel}
              documentCheck={documentCheck}
              photoIssue={previewPhotoIssue}
              busy={busy}
              dirty={editingCommon ? commonDirty : dirty}
              canPrint={!busy && !getPrintBlockingMessage(documentCheck)}
              onPrint={printCurrentDocument}
            />
          ) : homeGuide}
        </>
      )
      if (hasEditingTarget) {
        previewDocument = screen === 'careerPreview' ? (
          <CareerPreview
            fullName={previewContent.profile.fullName}
            documentDate={previewContent.documentDate}
            content={previewContent.careerHistory}
            layout={previewContent.layout}
          />
        ) : (
          <ResumePreview
            ref={resumePreviewRef}
            profile={previewContent.profile}
            content={previewContent.resume}
            documentDate={previewContent.documentDate}
            photoUrl={photoUrl}
          />
        )
      }
      break
    default:
      content = (
        <>
          {editingControls}
          {hasEditingTarget ? (
            <div className="workspace-scroll" role="region" aria-label="書類の入力欄" tabIndex={0}>
              <div className="workspace-editor-content">
                {screen === 'basic' && (
                  <>
                    <ResumeEditor key={editingCommon ? 'common' : application.id} {...resumeEditorProps} section="basic" />
                    <ResumePhotoPanel
                      hasDirectory={directory !== null}
                      hasPhotoPath={hasPhotoPath}
                      photoUrl={photoUrl}
                      photoLoading={photoLoading}
                      photoError={photoError}
                      busy={busy}
                      common={editingCommon}
                      onSelectPhoto={(file) => void runOperation(() => selectPhoto(file))}
                      onRemovePhoto={() => updateEditingProfile({ photoPath: null })}
                    />
                  </>
                )}
                {screen === 'resume' && (
                  <ResumeEditor key={editingCommon ? 'common' : application.id} {...resumeEditorProps} section="resume" />
                )}
                {screen === 'career' && (editingCommon ? (
                  <CareerContentEditor
                    content={commonCareerHistory}
                    disabled={busy}
                    onChange={editCommonCareerHistory}
                    onCareersChange={(update) => editCommonCareerHistory((current) => ({
                      ...current,
                      careers: update(current.careers),
                    }))}
                  />
                ) : (
                  <CareerEditor
                    application={application}
                    disabled={busy}
                    onChange={editApplication}
                    onImport={(request) => void runOperation(() => openProfileImport(request))}
                  />
                ))}
              </div>
            </div>
          ) : homeGuide}
        </>
      )
  }

  return (
    <DocumentWorkspaceTemplate
      screen={screen}
      onNavigate={navigate}
      busy={busy}
      statusMessage={busy ? '処理中です…' : message}
      previewDocument={previewDocument}
    >
      {content}
      {createDialogOpen && (
        <CreateApplicationDialog
          careers={commonCareerHistory.careers}
          onClose={() => setCreateDialogOpen(false)}
          onCreate={createFromCommonProfile}
        />
      )}
      {profileImport && (
        <ImportFromProfileDialog
          {...profileImport.request}
          careers={profileImport.careers}
          onClose={() => setProfileImport(null)}
        />
      )}
    </DocumentWorkspaceTemplate>
  )
}
