import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Button from '@mui/material/Button'
import type {
  ApplicationDocument,
  CareerEntry,
  CareerHistoryContent,
  DocumentLayout,
  PersonalProfile,
  ProfileCareerHistory,
  ProfileFile,
} from './types/documents'
import { isApplicationDocument } from './utils/validateApplication'
import CareerPreview from './components/CareerPreview'
import { CareerLayoutEditor } from './components/CareerLayoutEditor'
import ResumePreview from './components/ResumePreview'
import ResumeEditor from './components/ResumeEditor'
import { CareerEditor, CareerContentEditor, type CareerImportRequest } from './components/CareerEditor'
import { createApplicationFromProfile, getProfileDocumentContent } from './data/createApplicationFromProfile'
import { emptySelectionRecord, linkApplication, type LinkedApplication, type SelectionRecord } from './data/applicationSelection'
import { createDocumentLayout, getCareerSectionOrder, getResumeContent, keepCareerPageBreaks } from './data/documentLayout'
import { isProfileFile } from './utils/validateProfileFile'
import { checkDocument } from './utils/checkDocument'
import { checkResumeLayout } from './utils/resumeLayout'
import { savePhoto, loadPhoto } from './utils/photoStorage'
import { useResumePhoto } from './hooks/useResumePhoto'
import { useWorkspace } from './hooks/useWorkspace'
import { listDocumentFiles, type DocumentFileItem } from './utils/workspaceStorage'
import { findFile, writeJson } from './utils/jsonFiles'
import { formatLocalDate } from './utils/localDate'
import { readSelectionRecord, writeSelectionRecord } from './utils/selectionStorage'
import { ApplicationSelectionPanel } from './components/organisms/ApplicationSelectionPanel'
import { DocumentNotice } from './components/molecules/DocumentNotice'
import { DocumentManagementPanel } from './components/organisms/DocumentManagementPanel'
import { CreateApplicationDialog } from './components/organisms/CreateApplicationDialog'
import { EditingTargetPicker } from './components/organisms/EditingTargetPicker'
import { ImportFromProfileDialog } from './components/organisms/ImportFromProfileDialog'
import { OverwriteDocumentDialog } from './components/organisms/OverwriteDocumentDialog'
import { ResumePhotoPanel } from './components/organisms/ResumePhotoPanel'
import { PreviewControls } from './components/organisms/PreviewControls'
import type { WorkspaceScreen } from './components/organisms/WorkspaceSidebar'
import { WorkspaceHome } from './components/organisms/WorkspaceHome'
import { UnsavedChangesDialog } from './components/organisms/UnsavedChangesDialog'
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

async function readCommonProfile(directory: FileSystemDirectoryHandle): Promise<ProfileFile | null> {
  const handle = await findFile(directory, 'profile.json')
  if (!handle) return null

  const file = await handle.getFile()
  const data: unknown = JSON.parse(await file.text())
  if (!isProfileFile(data)) {
    throw new Error('共通プロフィールの形式が正しくありません。入力内容は保持しています。')
  }
  return data
}

async function readApplication(handle: FileSystemFileHandle): Promise<ApplicationDocument> {
  const file = await handle.getFile()
  const data: unknown = JSON.parse(await file.text())
  if (!isApplicationDocument(data)) {
    throw new Error('対応していない書類データです。入力内容は保持しています。')
  }
  return data
}

function makeProfileFile(profile: PersonalProfile, { careers, summary, skills }: ProfileCareerHistory, layout: DocumentLayout): ProfileFile {
  return { schemaVersion: 1, updatedAt: new Date().toISOString(), profile, careers, summary, skills, layout }
}

type CommonDocument = { careerHistory: CareerHistoryContent; layout: DocumentLayout }
type SelectionSession =
  | { status: 'ready'; applicationCaseId: string; record: SelectionRecord; dirty: boolean }
  | { status: 'error'; applicationCaseId: string; message: string }

function readySelection(record: SelectionRecord): SelectionSession {
  return { status: 'ready', applicationCaseId: record.applicationCaseId, record, dirty: false }
}

async function loadSelection(directory: FileSystemDirectoryHandle, applicationCaseId: string): Promise<SelectionSession> {
  try {
    return readySelection(await readSelectionRecord(directory, applicationCaseId))
  } catch (error) {
    return { status: 'error', applicationCaseId, message: getErrorMessage(error) }
  }
}

function emptyCommonDocument(): CommonDocument {
  return {
    careerHistory: { summary: '', skills: [], careers: [], selfPromotion: '' },
    layout: createDocumentLayout(),
  }
}

type EditorAction =
  | { kind: 'profile'; screen?: WorkspaceScreen }
  | { kind: 'document'; fileName: string }
  | { kind: 'create' }
  | { kind: 'duplicate'; document: LinkedApplication }

export default function App() {
  const [application, setApplication] = useState(() => createApplicationFromProfile(emptyCommonProfile(), ''))
  const [hasApplication, setHasApplication] = useState(false)
  const [editingCommon, setEditingCommon] = useState(true)
  const [commonProfile, setCommonProfile] = useState(emptyCommonProfile)
  const [commonDocument, setCommonDocument] = useState(emptyCommonDocument)
  const { careerHistory: commonCareerHistory, layout: commonLayout } = commonDocument
  const [commonDirty, setCommonDirty] = useState(false)
  const [commonProfileLoaded, setCommonProfileLoaded] = useState(false)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [selectionSession, setSelectionSession] = useState<SelectionSession | null>(null)
  const [pendingEditorAction, setPendingEditorAction] = useState<EditorAction | null>(null)
  const [overwriteDestinations, setOverwriteDestinations] = useState<DocumentFileItem[] | null>(null)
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

  // 書類管理で選んだ項目。編集中の書類は別に保持する。
  const [selectedName, setSelectedFileName] = useState('')
  const selectedFileName = selectedName === 'profile.json' || documentFiles.some((item) => item.fileName === selectedName)
    ? selectedName
    : ''

  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const operationRunning = useRef(false)
  const activeSelection = !editingCommon && hasApplication && selectionSession?.applicationCaseId === application.applicationCaseId
    ? selectionSession
    : null
  const selectionDirty = activeSelection?.status === 'ready' && activeSelection.dirty

  const editingProfile = editingCommon || !hasApplication ? commonProfile : application.profile
  const { photoUrl, photoError, photoLoading } = useResumePhoto(directory, editingProfile.photoPath)
  const hasPhotoPath = Boolean(editingProfile.photoPath)
  const previewPhotoIssue = previewType === 'resume' && hasPhotoPath && !photoUrl
    ? photoError
      ? { severity: 'error' as const, message: photoError }
      : { severity: 'info' as const, message: '写真を読み込んでいます。表示されてから印刷してください。' }
    : null

  useEffect(() => {
    if (!dirty && !commonDirty && !selectionDirty) return

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [dirty, commonDirty, selectionDirty])

  async function runOperation(operation: () => Promise<unknown>) {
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
    if ((dirty || commonDirty || selectionDirty) && !window.confirm(
      '現在のフォルダでの未保存の変更を破棄して、別の保存フォルダに切り替えますか？',
    )) return false

    setSelectedFileName('')
    resetApplication()
    setEditingCommon(true)
    resetCommonProfile()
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
      current === 'profile.json' || files.some((item) => item.fileName === current)
        ? current
        : '',
    )

    setMessage('書類一覧を更新しました。入力内容は変更していません。')
  }

  async function saveApplication(confirmOverwrite = true) {
    if (!directory || !hasApplication) return false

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

    const existingHandle = await findFile(directory, targetFileName)

    if (
      existingHandle && (confirmOverwrite || targetFileName !== currentFileName) &&
      !window.confirm(
        `${targetFileName}を現在の内容で上書きしますか？`,
      )
    ) {
      setMessage('保存をキャンセルしました。')
      return false
    }

    const savedApplication: LinkedApplication = {
      ...application,
      id: documentId,
      updatedAt: new Date().toISOString(),
    }

    const handle = existingHandle ?? await directory.getFileHandle(targetFileName, { create: true })
    await writeJson(handle, savedApplication)

    setApplication(savedApplication)
    setCurrentFileName(targetFileName)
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
    return true
  }

  function editSelection(update: (record: SelectionRecord) => SelectionRecord) {
    if (operationRunning.current || activeSelection?.status !== 'ready') return

    setSelectionSession((current) => current?.status === 'ready' && current.applicationCaseId === application.applicationCaseId
      ? { ...current, record: update(current.record), dirty: true }
      : current)
    setMessage('応募状況を変更しました。保存してください。')
  }

  async function saveSelection() {
    if (!directory || activeSelection?.status !== 'ready') return false
    await writeSelectionRecord(directory, activeSelection.record)
    setSelectionSession(readySelection(activeSelection.record))
    setMessage('応募状況を保存しました。')
    return true
  }

  async function saveSelectionFromToolbar() {
    if (!selectionDirty) return
    // 新しい案件は、再び開く入口となる書類を先に保存する。
    if (!currentFileName && !(await saveApplication())) return
    await saveSelection()
  }

  async function chooseOverwriteDestination() {
    if (!directory || !hasApplication) return

    const [profile, files] = await Promise.all([
      findFile(directory, 'profile.json'),
      listDocumentFiles(directory),
    ])
    setOverwriteDestinations([
      ...(profile ? [{ fileName: 'profile.json', label: '共通プロフィール ／ profile.json' }] : []),
      ...files.filter((item) => item.fileName !== currentFileName),
    ])
  }

  async function overwriteOtherFile(fileName: string) {
    if (!directory || !hasApplication || fileName === currentFileName) return

    const handle = await directory.getFileHandle(fileName)
    if (application.profile.photoPath) {
      await loadPhoto(directory, application.profile.photoPath)
    }

    if (fileName === 'profile.json') {
      const profileFile = makeProfileFile(application.profile, application.careerHistory, {
        ...application.layout,
        blankLineBetweenEducationAndEmployment: getResumeContent(application).blankLineBetweenEducationAndEmployment,
      })
      await writeJson(handle, profileFile)
      if (!commonDirty) applyCommonProfile(structuredClone(profileFile))
      setMessage('共通プロフィールを上書き保存しました。')
      return
    }

    const destination = await readApplication(handle)
    await writeJson(handle, {
      ...destination,
      updatedAt: new Date().toISOString(),
      jobTitle: application.jobTitle,
      documentDate: application.documentDate,
      profile: application.profile,
      resume: application.resume,
      careerHistory: application.careerHistory,
      layout: application.layout,
    } satisfies ApplicationDocument)

    try {
      const files = await listDocumentFiles(directory)
      updateDocumentFiles(() => files)
      setMessage(`${destination.companyName || '企業名未入力'}の書類（${fileName}）を上書き保存しました。`)
    } catch {
      setMessage(`${fileName}は上書き保存済みです。「一覧を更新」で書類一覧を読み直してください。`)
    }
  }

  async function selectPhoto(file: File) {
    if (!directory) {
      throw new Error('先にデータ保存フォルダを選択してください。')
    }

    const photoPath = await savePhoto(directory, file)
    updateEditingProfile({ photoPath })
  }

  async function deleteSelectedApplication() {
    if (!directory || !selectedFileName || selectedFileName === 'profile.json') return

    const selectedFile = documentFiles.find(
      (item) => item.fileName === selectedFileName,
    )
    if (!selectedFile) return

    const deletingCurrent = selectedFileName === currentFileName
    const editorNotice = deletingCurrent
      ? '\n編集中の書類を閉じます。' + (dirty || selectionDirty ? '未保存の入力内容も破棄されます。' : '')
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
      resetApplication()
      setEditingCommon(true)
    }
    setMessage(`${selectedFile.fileName}を削除しました。`)
  }

  function editApplication(
    update: (current: ApplicationDocument) => ApplicationDocument,
  ) {
    if (operationRunning.current) return

    setApplication((current) => ({ ...update(current), applicationCaseId: current.applicationCaseId }))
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

    const companyName = window.prompt('複製先の応募企業名を入力してください。')

    if (companyName === null) return

    if (!companyName.trim()) {
      setMessage('複製先の応募企業名を入力してください。')
      return
    }

    const now = new Date()
    const timestamp = now.toISOString()
    const duplicated: LinkedApplication = {
      ...structuredClone(application),
      id: crypto.randomUUID(),
      applicationCaseId: crypto.randomUUID(),
      companyName: companyName.trim(),
      createdAt: timestamp,
      updatedAt: timestamp,
      documentDate: formatLocalDate(now),
      status: 'draft',
    }

    requestEditorAction({ kind: 'duplicate', document: duplicated })
  }

  function openApplicationDraft(document: LinkedApplication, notice: string) {
    setApplication(document)
    setSelectionSession(readySelection(emptySelectionRecord(document.applicationCaseId)))
    setHasApplication(true)
    setCurrentFileName(null)
    setSelectedFileName('')
    setDirty(true)
    setEditingCommon(false)
    setScreen('basic')

    setMessage(notice)
  }


  async function saveCommonProfile(confirmOverwrite = true) {
    if (!directory || !editingCommon) return false

    if (commonProfile.photoPath) {
      await loadPhoto(directory, commonProfile.photoPath)
    }

    const existingHandle = await findFile(directory, 'profile.json')
    if (existingHandle && confirmOverwrite && !window.confirm('profile.jsonを現在の共通プロフィールで上書きしますか？')) {
      setMessage('共通プロフィールの保存をキャンセルしました。')
      return false
    }

    const handle = existingHandle ?? await directory.getFileHandle('profile.json', { create: true })
    await writeJson(handle, makeProfileFile(commonProfile, commonCareerHistory, commonLayout))
    setCommonProfileLoaded(true)
    setCommonDirty(false)
    setMessage('共通プロフィールをprofile.jsonに保存しました。')
    return true
  }

  function resetApplication() {
    setCurrentFileName(null)
    setApplication(createApplicationFromProfile(emptyCommonProfile(), ''))
    setHasApplication(false)
    setSelectionSession(null)
    setDirty(false)
  }

  function resetCommonProfile() {
    setCommonProfile(emptyCommonProfile())
    setCommonDocument(emptyCommonDocument())
    setCommonDirty(false)
    setCommonProfileLoaded(false)
  }

  function applyCommonProfile(data: ProfileFile) {
    setCommonProfile(data.profile)
    setCommonDocument({
      careerHistory: {
        careers: data.careers ?? [],
        summary: data.summary ?? '',
        skills: data.skills ?? [],
        selfPromotion: '',
      },
      layout: data.layout ?? createDocumentLayout(),
    })
    setCommonProfileLoaded(true)
    setCommonDirty(false)
  }

  function editCommonDocument(update: (current: CommonDocument) => CommonDocument) {
    if (operationRunning.current) return
    setCommonDocument(update)
    setCommonDirty(true)
    setMessage('共通プロフィールを変更しました。保存してください。')
  }

  function createFromCommonProfile(companyName: string, careers: CareerEntry[]) {
    const { summary, skills } = commonCareerHistory
    openApplicationDraft(
      createApplicationFromProfile(commonProfile, companyName, { summary, skills, careers }, commonLayout),
      '共通プロフィールから新しい書類を作成しました。内容を確認して保存してください。',
    )
    setCreateDialogOpen(false)
  }

  async function openProfileImport(request: CareerImportRequest) {
    const careers = directory && !commonDirty && !commonProfileLoaded
      ? (await readCommonProfile(directory))?.careers ?? []
      : commonCareerHistory.careers
    setProfileImport({ request, careers })
  }

  const previewContent = useMemo(
    () => {
      const target = editingCommon
        ? getProfileDocumentContent(commonProfile, commonCareerHistory, commonLayout)
        : application
      return { ...target, resume: getResumeContent(target) }
    },
    [editingCommon, commonProfile, commonCareerHistory, commonLayout, application],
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

  function getPrintBlockingMessage() {
    if (!previewType) return null
    if (previewPhotoIssue !== null) {
      return '写真の読み込みが完了していません。「基本情報」で写真を確認してください。'
    }

    const check = checkDocument(previewContent, previewType)
    const layoutErrors = previewType === 'resume'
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
    setMessage('')
    setScreen(target)

    const opensEditor = target === 'basic' || target === 'resume' || target === 'career' ||
      target === 'resumePreview' || target === 'careerPreview' || target === 'layout'
    if (opensEditor && directory && editingCommon && !commonProfileLoaded && !commonDirty) {
      const currentDirectory = directory
      void runOperation(async () => {
        const profile = await readCommonProfile(currentDirectory)
        if (profile) applyCommonProfile(profile)
        else setCommonProfileLoaded(true)
      })
    }
  }

  function requestEditorAction(action: EditorAction) {
    if (operationRunning.current) return

    if (action.kind === 'profile' && editingCommon) {
      if (action.screen) navigate(action.screen)
      return
    }

    if (action.kind === 'create' && !directory) {
      navigate('home')
      setMessage('「フォルダを選択する」で作業フォルダを接続してから、新規作成を選んでください。')
      return
    }

    if (editingCommon ? commonDirty : dirty || selectionDirty) {
      setPendingEditorAction(action)
      return
    }

    void runOperation(() => applyEditorAction(action))
  }

  async function applyEditorAction(action: EditorAction, decision?: 'save' | 'discard') {
    // 切り替え先の読み込みに失敗した場合は、編集中のデータを保持する。
    let nextDocument: LinkedApplication | undefined
    let nextProfile: ProfileFile | null | undefined
    if (action.kind === 'document') {
      if (!directory) return
      const handle = await directory.getFileHandle(action.fileName)
      nextDocument = await linkApplication(await readApplication(handle))
    } else if (action.kind !== 'duplicate' && directory && (
      action.kind === 'profile' ||
      (decision === 'discard' && editingCommon) ||
      (!commonProfileLoaded && !commonDirty)
    )) {
      nextProfile = await readCommonProfile(directory)
    }

    if (decision === 'save') {
      if (editingCommon) {
        if (!(await saveCommonProfile(false))) return
      } else {
        if (dirty && !(await saveApplication(false))) return
        if (selectionDirty && !(await saveSelection())) return
      }
      if (action.kind === 'document' && !editingCommon && action.fileName === currentFileName) {
        // 同じ書類を開き直す場合は、保存前に読み込んだ内容で上書きしない。
        return
      }
    } else if (decision === 'discard') {
      if (editingCommon) resetCommonProfile()
      else resetApplication()
    }

    if (nextProfile) applyCommonProfile(nextProfile)
    else if (nextProfile === null || action.kind === 'profile') {
      resetCommonProfile()
      setCommonProfileLoaded(directory !== null)
    }

    if (action.kind === 'create') {
      setCreateDialogOpen(true)
      return
    }
    if (action.kind === 'duplicate') {
      openApplicationDraft(
        action.document,
        '別企業用に複製しました。志望動機など、元の企業向けの文章を確認して保存してください。',
      )
      return
    }

    if (nextDocument && action.kind === 'document' && directory) {
      const nextSelection = await loadSelection(directory, nextDocument.applicationCaseId)
      setApplication(nextDocument)
      setSelectionSession(nextSelection)
      setHasApplication(true)
      setCurrentFileName(action.fileName)
      setDirty(false)
      setMessage(`${action.fileName}を読み込みました。`)
    } else {
      setMessage(nextProfile ? '共通プロフィールを読み込みました。' : '共通プロフィールを入力して保存できます。')
    }

    setEditingCommon(action.kind === 'profile')
    if (action.kind === 'profile' && action.screen) setScreen(action.screen)
  }

  function resolveEditorAction(decision: 'save' | 'discard') {
    if (!pendingEditorAction) return
    setPendingEditorAction(null)
    void runOperation(() => applyEditorAction(pendingEditorAction, decision))
  }

  const targetLabel = editingCommon
    ? '共通プロフィール'
    : hasApplication ? application.companyName || '企業名未入力' : '書類未選択'
  const hasEditingTarget = editingCommon || hasApplication
  const homeGuide = (
    <>
      <p>企業別書類を新規作成するか、保存済み書類を開いてください。</p>
      <Button type="button" variant="outlined" onClick={() => navigate('home')}>Homeへ</Button>
    </>
  )

  const showToolbar = screen !== 'home' && screen !== 'documents'
  const selectionScreen = screen === 'selection'
  const editingControls = showToolbar && (
    <div className="workspace-toolbar">
      <EditingTargetPicker
        label={targetLabel}
        value={editingCommon ? 'profile.json' : currentFileName ?? 'draft'}
        files={documentFiles}
        disabled={busy}
        onChange={(value) => requestEditorAction(value === 'profile.json'
          ? { kind: 'profile' }
          : { kind: 'document', fileName: value })}
      />
      <div className="actions">
        <Button
          type="button"
          variant="contained"
          disabled={busy || !directory || (selectionScreen ? !selectionDirty : !hasEditingTarget)}
          onClick={() => void runOperation(selectionScreen ? saveSelectionFromToolbar : editingCommon ? saveCommonProfile : saveApplication)}
        >
          {selectionScreen ? '応募状況を保存' : editingCommon ? '共通プロフィールを保存' : '編集中の書類を保存'}
        </Button>
        {editingCommon ? (
          <Button type="button" variant="outlined" disabled={busy} onClick={() => requestEditorAction({ kind: 'create' })}>
            企業別書類を新規作成
          </Button>
        ) : (
          <Button type="button" variant="outlined" disabled={busy} onClick={() => navigate('documents')}>書類の管理</Button>
        )}
        {selectionScreen && selectionDirty && <span>未保存の変更があります</span>}
      </div>
    </div>
  )

  const resumeEditorProps = {
    profile: editingProfile,
    blankLineEnabled: previewContent.resume.blankLineBetweenEducationAndEmployment ?? false,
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
          pickerSupported={supported}
          busy={busy}
          onEditProfile={() => requestEditorAction({ kind: 'profile', screen: 'basic' })}
          onCreate={() => requestEditorAction({ kind: 'create' })}
          onOpen={() => {
            if (directory) {
              navigate('basic')
              setMessage('「編集中の書類」から保存済みの書類を選んでください。')
            } else setMessage('「フォルダを選択する」で、保存済み書類のフォルダを接続してください。')
          }}
          onSelectFolder={() => void runOperation(selectDirectory)}
          onReconnect={() => void runOperation(async () => {
            setMessage('')
            await reconnectWorkspace()
          })}
        />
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
          onCreateFromProfile={() => requestEditorAction({ kind: 'create' })}
          onOverwriteOther={() => void runOperation(chooseOverwriteDestination)}
          onSelectFile={setSelectedFileName}
          onDelete={() => void runOperation(deleteSelectedApplication)}
          onRefresh={() => void runOperation(refreshDocumentFiles)}
        />
      )
      break
    case 'selection':
      content = activeSelection?.status === 'ready' ? (
        <ApplicationSelectionPanel
          key={application.applicationCaseId}
          companyName={application.companyName}
          jobTitle={application.jobTitle}
          fileName={currentFileName}
          record={activeSelection.record}
          busy={busy}
          onChange={editSelection}
        />
      ) : activeSelection?.status === 'error' ? (
        <>
          <DocumentNotice severity="error" messages={`${targetLabel}の選考記録を読み込めませんでした。${activeSelection.message}`} />
          <Button type="button" variant="outlined" disabled={busy || !directory} onClick={() => void runOperation(async () => {
            if (directory) setSelectionSession(await loadSelection(directory, application.applicationCaseId))
          })}>選考記録を読み込み直す</Button>
        </>
      ) : (
        <>
          <p>保存済みの応募案件は「編集中の書類」で選べます。新しく始める場合は企業別書類を作成してください。</p>
          {!directory && <Button type="button" variant="outlined" onClick={() => navigate('home')}>Homeで作業フォルダを接続</Button>}
        </>
      )
      break
    case 'layout':
      content = hasEditingTarget ? (
        <>
          <p>レイアウトの設定対象：{targetLabel}</p>
          <CareerLayoutEditor
            layout={previewContent.layout}
            careers={previewContent.careerHistory.careers}
            historyRows={editingProfile.education.length + editingProfile.employment.length}
            blankLineEnabled={resumeEditorProps.blankLineEnabled}
            editingCommon={editingCommon}
            disabled={busy}
            onChange={(update) => {
              if (editingCommon) editCommonDocument((current) => ({ ...current, layout: update(current.layout) }))
              else editApplication((current) => ({ ...current, layout: update(current.layout) }))
            }}
          />
        </>
      ) : documentFiles.length > 0 ? (
        <p>「編集中の書類」で企業別書類を選ぶと、レイアウトを編集できます。</p>
      ) : homeGuide
      break
    case 'resumePreview':
    case 'careerPreview':
      content = (
        <>
          {hasEditingTarget && previewType && documentCheck ? (
            <PreviewControls
              previewType={previewType}
              targetLabel={targetLabel}
              documentCheck={documentCheck}
              photoIssue={previewPhotoIssue}
              busy={busy}
              dirty={editingCommon ? commonDirty : dirty}
              canPrint={!busy && !previewPhotoIssue && documentCheck.errors.length === 0}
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
            includeSelfPromotion={!editingCommon}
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
                    order={getCareerSectionOrder(commonLayout, false)}
                    columnWidths={commonLayout.skillColumnWidths}
                    disabled={busy}
                    onChange={(update) => editCommonDocument((current) => ({
                      ...current,
                      careerHistory: update(current.careerHistory),
                    }))}
                    onCareersChange={(update, operation) => editCommonDocument((current) => {
                      const careers = update(current.careerHistory.careers)
                      return {
                        careerHistory: { ...current.careerHistory, careers },
                        layout: operation === 'remove' ? keepCareerPageBreaks(current.layout, careers) : current.layout,
                      }
                    })}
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
      toolbar={editingControls}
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
      {overwriteDestinations && (
        <OverwriteDocumentDialog
          sourceName={application.companyName}
          sourceFileName={currentFileName}
          destinations={overwriteDestinations}
          commonDirty={commonDirty}
          onClose={() => setOverwriteDestinations(null)}
          onOverwrite={(fileName) => {
            setOverwriteDestinations(null)
            void runOperation(() => overwriteOtherFile(fileName))
          }}
        />
      )}
      {pendingEditorAction && (
        <UnsavedChangesDialog
          targetLabel={targetLabel}
          canSave={directory !== null}
          onCancel={() => setPendingEditorAction(null)}
          onDiscard={() => resolveEditorAction('discard')}
          onSave={() => resolveEditorAction('save')}
        />
      )}
    </DocumentWorkspaceTemplate>
  )
}
