/**
 * @file 作業フォルダと各画面に共通する編集対象を管理し、書類・選考記録・応募先比較の保存や帳票の印刷を各画面につなぐ。
 */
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
import { ResumeLayoutEditor } from './components/ResumeLayoutEditor'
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
import { useComparisonDraft } from './hooks/useComparisonDraft'
import { availableApplicationFileName, listDocumentFiles, type DocumentFileItem } from './utils/workspaceStorage'
import { findFile, writeJson } from './utils/jsonFiles'
import { formatLocalDate } from './utils/localDate'
import { readSelectionRecord, writeSelectionRecord } from './utils/selectionStorage'
import { ApplicationSelectionPanel } from './components/organisms/ApplicationSelectionPanel'
import { ApplicationComparisonPanel } from './components/organisms/ApplicationComparisonPanel'
import { GuidePage } from './components/organisms/GuidePage'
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

/** ファイル操作やJSON読み込みのエラーを画面に表示する文言に変換する。 */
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

/** プロフィールが未登録のときに、基本情報や履歴書の入力欄で使う初期値を返す。 */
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

/** 作業フォルダの共通プロフィールを検証して読み込み、未作成ならnullを返す。 */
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

/** 企業別書類を読み込み、編集や上書きに使えるJSONか検証する。 */
async function readApplication(handle: FileSystemFileHandle): Promise<ApplicationDocument> {
  const file = await handle.getFile()
  const data: unknown = JSON.parse(await file.text())
  if (!isApplicationDocument(data)) {
    throw new Error('対応していない書類データです。入力内容は保持しています。')
  }
  return data
}

/** 共通プロフィールの内容を更新日時付きの保存形式にまとめる。 */
function makeProfileFile(profile: PersonalProfile, { careers, summary, skills }: ProfileCareerHistory, layout: DocumentLayout): ProfileFile {
  return { schemaVersion: 1, updatedAt: new Date().toISOString(), profile, careers, summary, skills, layout }
}

type CommonDocument = { careerHistory: CareerHistoryContent; layout: DocumentLayout }
type SelectionSession =
  | { status: 'ready'; applicationCaseId: string; record: SelectionRecord; dirty: boolean }
  | { status: 'error'; applicationCaseId: string; message: string }

/** 読み込み直後や保存直後の選考記録を、変更のない編集状態にする。 */
function readySelection(record: SelectionRecord): SelectionSession {
  return { status: 'ready', applicationCaseId: record.applicationCaseId, record, dirty: false }
}

/** 案件の選考記録を読み込み、失敗時も企業別書類を開けるようエラーを編集状態に保持する。 */
async function loadSelection(directory: FileSystemDirectoryHandle, applicationCaseId: string): Promise<SelectionSession> {
  try {
    return readySelection(await readSelectionRecord(directory, applicationCaseId))
  } catch (error) {
    return { status: 'error', applicationCaseId, message: getErrorMessage(error) }
  }
}

/** 共通プロフィールの職務経歴と帳票レイアウトの初期値を返す。 */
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

/** 画面を行き来しても入力を保持し、選択中のプロフィールまたは案件に対して操作を実行する。 */
export default function App() {
  const [application, setApplication] = useState(/** 書類未選択時に型の揃った初期値を作る。 */ () =>
    createApplicationFromProfile(emptyCommonProfile(), ''))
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
  // 編集画面とレイアウト設定画面では、画面遷移なしで印刷プレビューを開く。
  const printOnly = screen === 'resume' || screen === 'career' || screen === 'resumeLayout' || screen === 'careerLayout'
  const previewType = screen === 'resumePreview' || screen === 'resume' || screen === 'resumeLayout'
    ? 'resume'
    : screen === 'careerPreview' || screen === 'career' || screen === 'careerLayout' ? 'career' : null
  const comparison = useComparisonDraft(directory, screen === 'comparison')
  const comparisonDirty = comparison.dirty

  // 現在編集中の書類の保存先。複製直後は未保存なのでnull。
  const [currentFileName, setCurrentFileName] = useState<string | null>(null)

  // 一覧更新の結果にかかわらず、両方のプルダウンには確定済みの編集対象を表示する。
  const editingTargetValue = editingCommon ? 'profile.json' : currentFileName ?? 'draft'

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

  useEffect(/** 未保存の入力がある間だけ、タブを閉じる前の確認を登録する。 */ () => {
    if (!dirty && !commonDirty && !selectionDirty && !comparisonDirty) return

    /** 未保存の変更を残してタブを閉じたり再読み込みしたりする前に、ブラウザの確認を求める。 */
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    return /** 保存後や画面の破棄時に、タブを閉じる前の確認登録を解除する。 */ () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [dirty, commonDirty, selectionDirty, comparisonDirty])

  /** ファイル操作の同時実行を防ぎ、処理中の表示とエラー通知を管理する。 */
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

  /** フォルダを切り替える前に、入力の破棄を確認して旧フォルダの編集状態をリセットする。 */
  function switchFolderEditors() {
    if ((dirty || commonDirty || selectionDirty || comparisonDirty) && !window.confirm(
      '現在のフォルダでの未保存の変更を破棄して、別の保存フォルダに切り替えますか？',
    )) return false

    resetApplication()
    setEditingCommon(true)
    resetCommonProfile()
    setCreateDialogOpen(false)
    setProfileImport(null)
    comparison.reset()
    return true
  }

  /** フォルダ選択を開始し、切り替えを取りやめたときに通知する。 */
  async function selectDirectory() {
    const connected = await selectWorkspace(switchFolderEditors)
    setMessage(connected ? '' : 'フォルダの切り替えをキャンセルしました。')
  }

  /** 保存済み書類を再列挙し、書類の候補一覧を更新する。 */
  async function refreshDocumentFiles() {
    if (!directory) return

    const files = await listDocumentFiles(directory)
    updateDocumentFiles(/** 再列挙した書類で一覧を更新する。 */ () => files)

    setMessage('書類一覧を更新しました。入力内容は変更していません。')
  }

  /** 作業フォルダに比較データを保存し、成功時に利用者へ通知する。 */
  async function saveComparison() {
    if (await comparison.save()) setMessage('応募先比較を保存しました。')
  }

  /** 編集中の企業別書類を既存ファイルまたは新規ファイルに保存し、保存状態と一覧を更新する。 */
  async function saveApplication(confirmOverwrite = true) {
    if (!directory || editingCommon || !hasApplication) return false

    if (application.profile.photoPath) {
      await loadPhoto(directory, application.profile.photoPath)
    }

    // 保存済みの書類は読み込んだファイルに書き戻し、新規保存時にだけ名前を決める。
    const targetFileName = currentFileName ?? await availableApplicationFileName(directory, application.companyName, application.jobTitle)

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
      updateDocumentFiles(/** 保存後に取得した書類の一覧を反映する。 */ () => files)
      setMessage(`${targetFileName}を保存しました。`)
    } catch {
      setMessage(
        `${targetFileName}は保存済みです。` +
          '一覧の取得に失敗したため「一覧を更新」を押してください。',
      )
    }
    return true
  }

  /** 開いている案件の選考記録だけに変更を適用し、未保存として扱う。 */
  function editSelection(update: (record: SelectionRecord) => SelectionRecord) {
    if (operationRunning.current || activeSelection?.status !== 'ready') return

    setSelectionSession(/** 編集中の案件と一致する記録だけを更新する。 */ (current) =>
      current?.status === 'ready' && current.applicationCaseId === application.applicationCaseId
        ? { ...current, record: update(current.record), dirty: true }
        : current)
    setMessage('')
  }

  /** 選考記録を編集中の案件に紐づくファイルに書き込み、成功後に未保存表示を解除する。 */
  async function saveSelection() {
    if (!directory || activeSelection?.status !== 'ready') return false
    await writeSelectionRecord(directory, activeSelection.record)
    setSelectionSession(readySelection(activeSelection.record))
    setMessage('応募状況を保存しました。')
    return true
  }

  /** 「応募状況を保存」に応じて、未保存の選考記録を後で開ける状態にする。 */
  async function saveSelectionFromToolbar() {
    if (!selectionDirty) return
    // 新しい案件は、再び開く入口となる書類を先に保存する。
    if (!currentFileName && !(await saveApplication())) return
    await saveSelection()
  }

  /** 編集中の書類を除き、上書き先に選べる保存済みファイルを提示する。 */
  async function chooseOverwriteDestination() {
    if (!directory || (!editingCommon && !hasApplication)) return

    const [profile, files] = await Promise.all([
      editingCommon ? null : findFile(directory, 'profile.json'),
      listDocumentFiles(directory),
    ])
    setOverwriteDestinations([
      ...(profile ? [{ fileName: 'profile.json', label: '共通プロフィール ／ profile.json' }] : []),
      ...files.filter(/** コピー元の書類を上書き先の候補から外す。 */ (item) => item.fileName !== currentFileName),
    ])
  }

  /** 書類の内容を別ファイルにコピーし、共通プロフィールからは共通項目だけを反映する。 */
  async function overwriteOtherFile(fileName: string) {
    if (!directory || (!editingCommon && !hasApplication) || fileName === editingTargetValue) return

    const handle = await directory.getFileHandle(fileName)
    const sourceProfileFile = editingCommon ? await getEditingProfileFile(directory) : null
    const sourceProfile = sourceProfileFile?.profile ?? application.profile
    if (sourceProfile.photoPath) {
      await loadPhoto(directory, sourceProfile.photoPath)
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
    // 共通プロフィールには応募職種や志望動機などがないため、それらは保存先の値を引き継ぐ。
    const copiedContent = sourceProfileFile ? {
      careerHistory: {
        ...destination.careerHistory,
        summary: sourceProfileFile.summary ?? '',
        skills: sourceProfileFile.skills ?? [],
        careers: sourceProfileFile.careers ?? [],
      },
      layout: {
        ...(sourceProfileFile.layout ?? createDocumentLayout()),
        blankLineBetweenEducationAndEmployment: sourceProfileFile.layout?.blankLineBetweenEducationAndEmployment ?? false,
      },
    } : {
      jobTitle: application.jobTitle,
      documentDate: application.documentDate,
      resume: application.resume,
      careerHistory: application.careerHistory,
      layout: application.layout,
    }
    await writeJson(handle, {
      ...destination,
      ...copiedContent,
      updatedAt: new Date().toISOString(),
      profile: sourceProfile,
    } satisfies ApplicationDocument)

    try {
      const files = await listDocumentFiles(directory)
      updateDocumentFiles(/** 上書き後の企業名や職種を含む書類一覧を反映する。 */ () => files)
      setMessage(`${destination.companyName || '企業名未入力'}の書類（${fileName}）を上書き保存しました。`)
    } catch {
      setMessage(`${fileName}は上書き保存済みです。「一覧を更新」で書類一覧を読み直してください。`)
    }
  }

  /** 顔写真を作業フォルダに保存し、編集対象に写真の参照を設定する。 */
  async function selectPhoto(file: File) {
    if (!directory) {
      throw new Error('先にデータ保存フォルダを選択してください。')
    }

    const photoPath = await savePhoto(directory, file)
    updateEditingProfile({ photoPath })
  }

  /** 編集中の保存済み書類の削除を確認し、削除成功後に共通プロフィールへ戻す。 */
  async function deleteCurrentApplication() {
    if (!directory || editingCommon || !currentFileName) return

    const editorNotice = '\n編集中の書類を閉じます。' + (dirty || selectionDirty ? '未保存の入力内容も破棄されます。' : '')
    if (
      !window.confirm(
        `「${application.companyName || '企業名未入力'} ／ ${currentFileName}」を削除しますか？` + editorNotice,
      )
    ) {
      setMessage('削除をキャンセルしました。')
      return
    }

    await directory.getFileHandle(currentFileName)
    await directory.removeEntry(currentFileName)

    updateDocumentFiles(/** 削除を終えた書類だけを一覧から取り除く。 */ (files) =>
      files.filter(/** 削除したファイルとは異なる書類を残す。 */ (item) => item.fileName !== currentFileName),
    )
    resetApplication()
    setEditingCommon(true)
    setMessage(`${currentFileName}を削除しました。`)
  }

  /** 同じ案件IDを保ったまま企業別書類の編集内容を反映し、未保存として扱う。 */
  function editApplication(
    update: (current: ApplicationDocument) => ApplicationDocument,
  ) {
    if (operationRunning.current) return

    setApplication(/** 更新後も現在の応募案件IDを保持する。 */ (current) =>
      ({ ...update(current), applicationCaseId: current.applicationCaseId }))
    setDirty(true)
    setMessage('')
  }

  /** 基本情報や履歴書の入力を、選択中の共通プロフィールまたは企業別書類に反映する。 */
  function updateEditingProfile(patch: Partial<PersonalProfile>) {
    if (editingCommon) {
      setCommonProfile(/** 共通プロフィールの入力された項目だけを上書きする。 */ (current) => ({ ...current, ...patch }))
      setCommonDirty(true)
    } else {
      setApplication(/** 企業別書類に含まれるプロフィールの入力された項目だけを上書きする。 */ (current) =>
        ({ ...current, profile: { ...current.profile, ...patch } }))
      setDirty(true)
    }
    setMessage('')
  }

  /** 編集中の書類から別企業用の下書きを作り、独立した応募案件IDを割り当てる。 */
  function duplicateApplication() {
    if (operationRunning.current || editingCommon || !hasApplication) return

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

  /** 新規作成や複製で得た書類を、空の選考記録とともに未保存の下書きとして開く。 */
  function openApplicationDraft(document: LinkedApplication, notice: string) {
    setApplication(document)
    setSelectionSession(readySelection(emptySelectionRecord(document.applicationCaseId)))
    setHasApplication(true)
    setCurrentFileName(null)
    setDirty(true)
    setEditingCommon(false)
    setScreen('basic')

    setMessage(notice)
  }


  /** 編集内容を保存形式で返し、Homeからの初回操作ではフォルダの保存済みデータを読み込む。 */
  async function getEditingProfileFile(folder: FileSystemDirectoryHandle) {
    // 編集画面を一度も開いていない場合に、初期値で保存済みの内容を上書きするのを防ぐ。
    if (!commonProfileLoaded && !commonDirty) {
      const savedProfile = await readCommonProfile(folder)
      if (savedProfile) return savedProfile
    }
    return makeProfileFile(commonProfile, commonCareerHistory, commonLayout)
  }

  /** 共通プロフィールをprofile.jsonに保存し、成功後に入力と保存状態を同期する。 */
  async function saveCommonProfile(confirmOverwrite = true) {
    if (!directory || !editingCommon) return false

    const profileFile = await getEditingProfileFile(directory)
    if (profileFile.profile.photoPath) {
      await loadPhoto(directory, profileFile.profile.photoPath)
    }

    const existingHandle = await findFile(directory, 'profile.json')
    if (existingHandle && confirmOverwrite && !window.confirm('profile.jsonを現在の共通プロフィールで上書きしますか？')) {
      setMessage('共通プロフィールの保存をキャンセルしました。')
      return false
    }

    const handle = existingHandle ?? await directory.getFileHandle('profile.json', { create: true })
    await writeJson(handle, { ...profileFile, updatedAt: new Date().toISOString() })
    applyCommonProfile(profileFile)
    setMessage('共通プロフィールをprofile.jsonに保存しました。')
    return true
  }

  /** 書類を閉じる際に、企業別書類の保存先・入力・選考記録をリセットする。 */
  function resetApplication() {
    setCurrentFileName(null)
    setApplication(createApplicationFromProfile(emptyCommonProfile(), ''))
    setHasApplication(false)
    setSelectionSession(null)
    setDirty(false)
  }

  /** フォルダの切り替えや変更の破棄に備え、共通プロフィールを初期状態に戻す。 */
  function resetCommonProfile() {
    setCommonProfile(emptyCommonProfile())
    setCommonDocument(emptyCommonDocument())
    setCommonDirty(false)
    setCommonProfileLoaded(false)
  }

  /** 読み込んだ共通プロフィールを反映し、旧形式で省略された項目には初期値を補う。 */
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

  /** 共通プロフィールの職務経歴やレイアウトに変更を適用し、未保存として扱う。 */
  function editCommonDocument(update: (current: CommonDocument) => CommonDocument) {
    if (operationRunning.current) return
    setCommonDocument(update)
    setCommonDirty(true)
    setMessage('')
  }

  /** 共通プロフィールの内容と選択した職歴・案件から企業別書類を新規作成する。 */
  function createFromCommonProfile(companyName: string, careers: CareerEntry[]) {
    const { summary, skills } = commonCareerHistory
    openApplicationDraft(
      createApplicationFromProfile(commonProfile, companyName, { summary, skills, careers }, commonLayout),
      '共通プロフィールから新しい書類を作成しました。内容を確認して保存してください。',
    )
    setCreateDialogOpen(false)
  }

  /** 共通プロフィールの職歴・プロジェクトを用意し、編集中の書類への取り込みダイアログを開く。 */
  async function openProfileImport(request: CareerImportRequest) {
    const careers = directory && !commonDirty && !commonProfileLoaded
      ? (await readCommonProfile(directory))?.careers ?? []
      : commonCareerHistory.careers
    setProfileImport({ request, careers })
  }

  const previewContent = useMemo(
    /** 現在の編集対象から、帳票の表示とチェックに使うデータを組み立てる。 */ () => {
      const target = editingCommon
        ? getProfileDocumentContent(commonProfile, commonCareerHistory, commonLayout)
        : application
      return { ...target, resume: getResumeContent(target) }
    },
    [editingCommon, commonProfile, commonCareerHistory, commonLayout, application],
  )
  const resumePreviewRef = useRef<HTMLElement>(null)
  const [resumeLayoutErrors, setResumeLayoutErrors] = useState<string[]>([])

  useEffect(/** 履歴書プレビューの表示内容が変わったときにレイアウトを検査する。 */ () => {
    if (previewType !== 'resume' || (!editingCommon && !hasApplication)) return

    let cancelled = false
    void document.fonts.ready.then(/** フォントが揃った後の帳票を検査する。 */ () => {
      if (!cancelled) {
        setResumeLayoutErrors(checkResumeLayout(previewContent.resume, previewContent.layout, resumePreviewRef.current))
      }
    })
    return /** 画面を離れた後や入力が更新された後の検査結果を破棄する。 */ () => { cancelled = true }
  }, [previewType, editingCommon, hasApplication, previewContent, photoUrl])

  const documentCheck = previewType ? checkDocument(previewContent, previewType) : null
  if (previewType === 'resume') documentCheck?.errors.push(...resumeLayoutErrors)

  /** 写真の状態と表示中の帳票を確認し、印刷前に修正が必要なら案内を返す。 */
  function getPrintBlockingMessage() {
    if (!previewType) return null
    if (previewPhotoIssue !== null) {
      return '写真の読み込みが完了していません。「基本情報」で写真を確認してください。'
    }

    const check = checkDocument(previewContent, previewType)
    const layoutErrors = previewType === 'resume'
      ? checkResumeLayout(previewContent.resume, previewContent.layout, resumePreviewRef.current)
      : []
    const errors = [...check.errors, ...layoutErrors]
    if (errors.length === 0) return null
    // 編集画面とレイアウト設定画面では、修正内容を通知欄に表示する。
    return printOnly
      ? `印刷前に修正してください。 ${errors.join(' ')}`
      : '印刷前に、プレビューに表示されたエラーを修正してください。'
  }

  /** 印刷直前の確認を通過した帳票をブラウザの印刷ダイアログに渡す。 */
  function printCurrentDocument() {
    if (operationRunning.current || !previewType || (!editingCommon && !hasApplication)) return

    const blockingMessage = getPrintBlockingMessage()
    if (blockingMessage) {
      setMessage(blockingMessage)
      return
    }

    setMessage('')
    window.print()
  }


  /** 表示画面を切り替え、共通プロフィールの入力・表示に必要な場合は保存データを読み込む。 */
  function navigate(target: WorkspaceScreen) {
    setMessage('')
    setScreen(target)

    const opensEditor = target === 'basic' || target === 'resume' || target === 'career' ||
      target === 'resumePreview' || target === 'careerPreview' || target === 'resumeLayout' || target === 'careerLayout'
    if (opensEditor && directory && editingCommon && !commonProfileLoaded && !commonDirty) {
      const currentDirectory = directory
      void runOperation(/** 編集画面を初めて開くとき、保存済みの共通プロフィールを反映する。 */ async () => {
        const profile = await readCommonProfile(currentDirectory)
        if (profile) applyCommonProfile(profile)
        else setCommonProfileLoaded(true)
      })
    }
  }

  /** 編集対象の切り替えや新規作成を受け付け、未保存の変更があれば先に確認する。 */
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

    void runOperation(/** 未保存の変更がない場合は、依頼された編集対象の操作を始める。 */ () => applyEditorAction(action))
  }

  /** 書類管理と編集画面のプルダウンから、同じ手順で編集対象の切り替えを依頼する。 */
  function selectEditingTarget(value: string) {
    if (value === editingTargetValue) return

    requestEditorAction(value === 'profile.json'
      ? { kind: 'profile' }
      : { kind: 'document', fileName: value })
  }

  /** 切り替え先の書類を検証し、未保存の変更の扱いを反映してから編集対象を確定する。 */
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
    }

    // 同じ案件の別書類を開く場合も、選考記録は現在の変更を保存した後に読み込む。
    const nextSelection = nextDocument && directory
      ? await loadSelection(directory, nextDocument.applicationCaseId)
      : null

    // ここで読み込みが完了しているため、入力とプルダウンを同じ更新で切り替えられる。
    if (decision === 'discard' && editingCommon) resetCommonProfile()
    if (nextProfile) applyCommonProfile(nextProfile)
    else if (nextProfile === null || action.kind === 'profile') {
      resetCommonProfile()
      setCommonProfileLoaded(directory !== null)
    }

    if (action.kind === 'create') {
      if (decision === 'discard' && !editingCommon) {
        resetApplication()
        setEditingCommon(true)
      }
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

    if (nextDocument && action.kind === 'document') {
      setApplication(nextDocument)
      setSelectionSession(nextSelection)
      setHasApplication(true)
      setCurrentFileName(action.fileName)
      setDirty(false)
      setMessage(screen === 'home' ? '' : `${action.fileName}を読み込みました。`)
    } else {
      resetApplication()
      setMessage(screen === 'home' && !(action.kind === 'profile' && action.screen)
        ? ''
        : nextProfile ? '共通プロフィールを読み込みました。' : '共通プロフィールを入力して保存できます。')
    }

    setEditingCommon(action.kind === 'profile')
    if (action.kind === 'profile' && action.screen) setScreen(action.screen)
  }

  /** 保存確認ダイアログの結果を受け取り、保留中の操作を再開する。 */
  function resolveEditorAction(decision: 'save' | 'discard') {
    if (!pendingEditorAction) return
    setPendingEditorAction(null)
    void runOperation(/** 保存確認の結果を保留中の操作に渡す。 */ () => applyEditorAction(pendingEditorAction, decision))
  }

  const targetLabel = editingCommon
    ? '共通プロフィール'
    : hasApplication ? application.companyName || '企業名未入力' : '書類未選択'
  const hasEditingTarget = editingCommon || hasApplication
  const editingTargetDirty = editingCommon ? commonDirty : dirty || selectionDirty
  const homeGuide = (
    <>
      <p>企業別書類を新規作成するか、保存済み書類を開いてください。</p>
      <Button type="button" variant="outlined" onClick={/** 書類を開く入口のあるHomeを表示する。 */ () => navigate('home')}>Homeへ</Button>
    </>
  )

  const showToolbar = screen !== 'home' && screen !== 'comparison' && screen !== 'guide'
  const selectionScreen = screen === 'selection'
  const editingControls = showToolbar && (
    <div className="workspace-toolbar">
      <EditingTargetPicker
        label={targetLabel}
        value={editingTargetValue}
        files={documentFiles}
        disabled={busy}
        dirty={editingTargetDirty}
        onChange={selectEditingTarget}
      />
      <div className="actions">
        <Button
          type="button"
          variant="contained"
          disabled={busy || !directory || (selectionScreen ? !selectionDirty : !hasEditingTarget)}
          onClick={/** 表示中の画面と編集対象に応じた保存処理を実行する。 */ () =>
            void runOperation(selectionScreen ? saveSelectionFromToolbar : editingCommon ? saveCommonProfile : saveApplication)}
        >
          {selectionScreen ? '応募状況を保存' : '書類を保存'}
        </Button>
        {printOnly && (
          <Button
            type="button"
            variant="outlined"
            disabled={busy || !hasEditingTarget}
            onClick={printCurrentDocument}
          >
            プレビュー
          </Button>
        )}
        {editingCommon ? (
          <Button type="button" variant="outlined" disabled={busy}
            onClick={/** 共通プロフィールを使う書類の新規作成を依頼する。 */ () => requestEditorAction({ kind: 'create' })}>
            書類を作成
          </Button>
        ) : (
          <Button type="button" variant="outlined" disabled={busy}
            onClick={/** 編集中の書類を維持したまま、書類管理があるHomeに戻る。 */ () => navigate('home')}>書類の管理</Button>
        )}
      </div>
    </div>
  )

  /** レイアウト設定を現在の編集対象にのみ反映する。 */
  function updateEditingLayout(update: (current: DocumentLayout) => DocumentLayout) {
    if (editingCommon) editCommonDocument((current) => ({ ...current, layout: update(current.layout) }))
    else editApplication((current) => ({ ...current, layout: update(current.layout) }))
  }

  const resumeEditorProps = {
    profile: editingProfile,
    layout: previewContent.layout,
    blankLineEnabled: previewContent.resume.blankLineBetweenEducationAndEmployment ?? false,
    disabled: busy,
    onProfileChange: updateEditingProfile,
    document: editingCommon ? undefined : { application, onChange: editApplication },
  }

  let content: ReactNode

  switch (screen) {
    case 'guide':
      content = <GuidePage />
      break
    case 'home':
      content = (
        <WorkspaceHome
          connection={connection}
          pickerSupported={supported}
          busy={busy}
          onEditProfile={/** 共通プロフィールに切り替え、基本情報を表示する。 */ () => requestEditorAction({ kind: 'profile', screen: 'basic' })}
          onCreate={/** Homeから企業別書類の新規作成を依頼する。 */ () => requestEditorAction({ kind: 'create' })}
          onOpen={/** 保存済み書類を選べる編集画面に移動し、フォルダ未接続時は接続を案内する。 */ () => {
            if (directory) {
              navigate('basic')
              setMessage('「編集中の書類」から保存済みの書類を選んでください。')
            } else setMessage('「フォルダを選択する」で、保存済み書類のフォルダを接続してください。')
          }}
          onSelectFolder={/** Homeから作業フォルダの選択を開始する。 */ () => void runOperation(selectDirectory)}
          onReconnect={/** 保存済み作業フォルダへの再接続を開始する。 */ () =>
            void runOperation(/** 古い通知を消してフォルダに再接続する。 */ async () => {
              setMessage('')
              await reconnectWorkspace()
            })}
        >
          <DocumentManagementPanel
            busy={busy}
            dirty={editingTargetDirty}
            hasDirectory={directory !== null}
            targetLabel={targetLabel}
            jobTitle={application.jobTitle}
            editingTargetValue={editingTargetValue}
            documentFiles={documentFiles}
            onSave={/** 現在の編集対象を保存する。 */ () => void runOperation(editingCommon ? saveCommonProfile : saveApplication)}
            onDuplicate={duplicateApplication}
            onCreateFromProfile={/** 共通プロフィールを選んだ状態から企業別書類の新規作成を依頼する。 */ () => requestEditorAction({ kind: 'create' })}
            onOverwriteOther={/** 編集中の内容をコピーする別ファイルの候補を表示する。 */ () => void runOperation(chooseOverwriteDestination)}
            onSelectFile={selectEditingTarget}
            onDelete={/** 編集中の保存済み書類の削除を依頼する。 */ () => void runOperation(deleteCurrentApplication)}
            onRefresh={/** 作業フォルダの書類を再列挙する。 */ () => void runOperation(refreshDocumentFiles)}
          />
        </WorkspaceHome>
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
          <Button type="button" variant="outlined" disabled={busy || !directory}
            onClick={/** 読み込みに失敗した選考記録の再取得を依頼する。 */ () =>
              void runOperation(/** 編集中の案件の記録を作業フォルダから読み込む。 */ async () => {
                if (directory) setSelectionSession(await loadSelection(directory, application.applicationCaseId))
              })}>選考記録を読み込み直す</Button>
        </>
      ) : (
        <>
          <p>保存済みの応募案件は「編集中の書類」で選べます。新しく始める場合は企業別書類を作成してください。</p>
          {!directory && <Button type="button" variant="outlined"
            onClick={/** 作業フォルダを接続できるHomeを開く。 */ () => navigate('home')}>Homeで作業フォルダを接続</Button>}
        </>
      )
      break
    case 'comparison':
      if (!directory) {
        content = (
          <>
            <p>応募先を比較するには、Homeで作業フォルダを接続してください。</p>
            <Button type="button" variant="outlined" onClick={/** 作業フォルダを接続できる画面を開く。 */ () => navigate('home')}>Homeへ</Button>
          </>
        )
      } else if (comparison.draft.status === 'error') {
        content = (
          <>
            <DocumentNotice severity="error" messages={`応募先比較を読み込めませんでした。${getErrorMessage(comparison.draft.error)}`} />
            <Button type="button" variant="outlined" onClick={comparison.reset}>応募先比較を読み込み直す</Button>
          </>
        )
      } else if (comparison.draft.status === 'ready') {
        content = (
          <ApplicationComparisonPanel
            directory={directory}
            files={documentFiles}
            data={comparison.draft.data}
            pendingStage={selectionDirty && activeSelection?.status === 'ready' ? activeSelection.record : undefined}
            dirty={comparisonDirty}
            busy={busy}
            onChange={comparison.edit}
            onSave={/** 保存操作を他のファイル操作と同じ手順で実行する。 */ () => void runOperation(saveComparison)}
            onOpenHome={/** 企業別書類を作成できるHomeを開く。 */ () => navigate('home')}
          />
        )
      } else {
        content = <p role="status">応募先比較を読み込んでいます…</p>
      }
      break
    case 'resumeLayout':
    case 'careerLayout':
      content = hasEditingTarget ? (
        <>
          <p>レイアウトの設定対象：{targetLabel}</p>
          {screen === 'resumeLayout' ? (
            <ResumeLayoutEditor
              layout={previewContent.layout}
              blankLineEnabled={resumeEditorProps.blankLineEnabled}
              disabled={busy}
              onChange={updateEditingLayout}
            />
          ) : (
            <CareerLayoutEditor
              layout={previewContent.layout}
              careers={previewContent.careerHistory.careers}
              editingCommon={editingCommon}
              disabled={busy}
              onChange={updateEditingLayout}
            />
          )}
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
                      onSelectPhoto={/** 選ばれた写真の取り込み処理を始める。 */ (file) =>
                        void runOperation(/** 受け取った写真を作業フォルダに保存する。 */ () => selectPhoto(file))}
                      onRemovePhoto={/** 編集対象の顔写真の参照を解除する。 */ () => updateEditingProfile({ photoPath: null })}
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
                    onChange={/** 職務経歴書の入力を共通プロフィールに反映する。 */ (update) =>
                      editCommonDocument(/** 共通プロフィールの職務経歴だけを更新する。 */ (current) => ({
                        ...current,
                        careerHistory: update(current.careerHistory),
                      }))}
                    onCareersChange={/** 共通プロフィールの職歴や案件の操作を処理する。 */ (update, operation) =>
                      editCommonDocument(/** 並びや内容を更新し、削除時は不要になった改ページ指定も除く。 */ (current) => {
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
                    onImport={/** 職歴・案件の取り込み操作を受け付ける。 */ (request) =>
                      void runOperation(/** 共通プロフィールから選ぶダイアログを開く。 */ () => openProfileImport(request))}
                  />
                ))}
              </div>
            </div>
          ) : homeGuide}
        </>
      )
  }

  // 各画面で同じ帳票を使用し、未保存の入力やレイアウト設定も反映する。
  const previewDocument = hasEditingTarget && previewType === 'career' ? (
    <CareerPreview
      fullName={previewContent.profile.fullName}
      documentDate={previewContent.documentDate}
      content={previewContent.careerHistory}
      layout={previewContent.layout}
      includeSelfPromotion={!editingCommon}
    />
  ) : hasEditingTarget && previewType === 'resume' ? (
    <ResumePreview
      ref={resumePreviewRef}
      profile={previewContent.profile}
      content={previewContent.resume}
      layout={previewContent.layout}
      documentDate={previewContent.documentDate}
      photoUrl={photoUrl}
    />
  ) : null

  return (
    <DocumentWorkspaceTemplate
      screen={screen}
      onNavigate={navigate}
      busy={busy}
      statusMessage={busy ? '処理中です…' : message}
      toolbar={editingControls}
      previewDocument={previewDocument}
      printOnly={printOnly}
    >
      {content}
      {createDialogOpen && (
        <CreateApplicationDialog
          careers={commonCareerHistory.careers}
          onClose={/** 新規作成ダイアログを閉じる。 */ () => setCreateDialogOpen(false)}
          onCreate={createFromCommonProfile}
        />
      )}
      {profileImport && (
        <ImportFromProfileDialog
          {...profileImport.request}
          careers={profileImport.careers}
          onClose={/** 職歴・案件の取り込みダイアログを閉じる。 */ () => setProfileImport(null)}
        />
      )}
      {overwriteDestinations && (
        <OverwriteDocumentDialog
          sourceName={targetLabel}
          sourceFileName={editingCommon ? 'profile.json' : currentFileName}
          destinations={overwriteDestinations}
          commonDirty={commonDirty}
          onClose={/** 上書き先選択ダイアログを閉じる。 */ () => setOverwriteDestinations(null)}
          onOverwrite={/** 上書き先の決定を受け取り、ダイアログを閉じて保存を開始する。 */ (fileName) => {
            setOverwriteDestinations(null)
            void runOperation(/** 選択されたファイルに編集中の内容をコピーする。 */ () => overwriteOtherFile(fileName))
          }}
        />
      )}
      {pendingEditorAction && (
        <UnsavedChangesDialog
          targetLabel={targetLabel}
          canSave={directory !== null}
          onCancel={/** 保留中の編集対象切り替えを取り消す。 */ () => setPendingEditorAction(null)}
          onDiscard={/** 入力を破棄して保留中の操作を再開する。 */ () => resolveEditorAction('discard')}
          onSave={/** 入力を保存して保留中の操作を再開する。 */ () => resolveEditorAction('save')}
        />
      )}
    </DocumentWorkspaceTemplate>
  )
}
