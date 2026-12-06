import type { ApplicationDocument, CareerEntry, DocumentLayout, PersonalProfile, SkillEntry } from '../types/documents'
import { isSkillColumnWidths } from './skillColumnWidths'
import { isApplicationCaseId } from '../data/applicationSelection'

type JsonObject = Record<string, unknown>

export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function hasStrings(value: JsonObject, keys: string[]): boolean {
  return keys.every((key) => typeof value[key] === 'string')
}

export function isArrayOf(
  value: unknown,
  validate: (item: unknown) => boolean,
): boolean {
  return Array.isArray(value) && value.every(validate)
}

function isString(value: unknown): boolean {
  return typeof value === 'string'
}

function isDatedEntry(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, ['id', 'year', 'month', 'description'])
  )
}

function isAddress(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, ['postalCode', 'address', 'addressKana'])
  )
}

export function isPersonalProfile(value: unknown): value is PersonalProfile {
  return (
    isObject(value) &&
    hasStrings(value, [
      'fullName',
      'fullNameKana',
      'birthDate',
      'gender',
      'phone',
      'email',
    ]) &&
    isAddress(value.currentAddress) &&
    isAddress(value.contactAddress) &&
    typeof value.useCurrentAddressForContact === 'boolean' &&
    isArrayOf(value.education, isDatedEntry) &&
    isArrayOf(value.employment, isDatedEntry) &&
    isArrayOf(value.qualifications, isDatedEntry) &&
    (value.photoPath === null || typeof value.photoPath === 'string')
  )
}

function isSkill(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, [
      'id',
      'category',
      'technology',
      'experience',
      'description',
    ])
  )
}

export function isSkillList(value: unknown): value is SkillEntry[] {
  return isArrayOf(value, isSkill)
}

function isProject(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, [
      'id',
      'name',
      'startDate',
      'endDate',
      'overview',
      'responsibilities',
      'achievements',
      'technologies',
      'role',
      'teamSize',
    ]) &&
    (value.developmentEnvironment === undefined || isString(value.developmentEnvironment)) &&
    typeof value.ongoing === 'boolean'
  )
}

function isCareer(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, [
      'id',
      'companyName',
      'startDate',
      'endDate',
      'employmentType',
      'businessDescription',
    ]) &&
    typeof value.ongoing === 'boolean' &&
    isArrayOf(value.projects, isProject)
  )
}

export function isCareerList(value: unknown): value is CareerEntry[] {
  return isArrayOf(value, isCareer)
}

function isCareerHistory(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, ['summary', 'selfPromotion']) &&
    isSkillList(value.skills) &&
    isCareerList(value.careers)
  )
}

function isSectionId(value: unknown): boolean {
  return (
    value === 'summary' ||
    value === 'skills' ||
    value === 'careers' ||
    value === 'selfPromotion'
  )
}

export function isDocumentLayout(value: unknown): value is DocumentLayout {
  if (!isObject(value)) return false

  const order = value.careerSectionOrder

  return (
    value.resumeTemplate === 'mhlw-a4' &&
    value.resumeTemplateVersion === 1 &&
    value.careerTemplate === 'standard-a4' &&
    value.careerTemplateVersion === 1 &&
    (value.skillColumnWidths === undefined || isSkillColumnWidths(value.skillColumnWidths)) &&
    (order === undefined ||
      (Array.isArray(order) && order.length === 4 && order.every(isSectionId) && new Set(order).size === 4)) &&
    (value.blankLineBetweenEducationAndEmployment === undefined ||
      typeof value.blankLineBetweenEducationAndEmployment === 'boolean') &&
    isArrayOf(value.pageBreakBeforeSectionIds, isSectionId) &&
    isArrayOf(value.pageBreakBeforeCareerIds, isString) &&
    isArrayOf(value.pageBreakBeforeProjectIds, isString)
  )
}

export function isApplicationDocument(
  value: unknown,
): value is ApplicationDocument {
  return (
    isObject(value) &&
    value.schemaVersion === 1 &&
    (value.applicationCaseId === undefined || isApplicationCaseId(value.applicationCaseId)) &&
    hasStrings(value, [
      'id',
      'companyName',
      'jobTitle',
      'createdAt',
      'updatedAt',
      'documentDate',
    ]) &&
    (value.status === 'draft' || value.status === 'submitted') &&
    isPersonalProfile(value.profile) &&
    isObject(value.resume) &&
    hasStrings(value.resume, ['motivation', 'personalRequests']) &&
    (value.resume.blankLineBetweenEducationAndEmployment === undefined ||
      typeof value.resume.blankLineBetweenEducationAndEmployment === 'boolean') &&
    isCareerHistory(value.careerHistory) &&
    isDocumentLayout(value.layout)
  )
}
