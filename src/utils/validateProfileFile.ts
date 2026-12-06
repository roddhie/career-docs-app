import type { ProfileFile } from '../types/documents'
import { isCareerList, isDocumentLayout, isPersonalProfile, isSkillList } from './validateApplication'

export function isProfileFile(value: unknown): value is ProfileFile {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    return false
  }

  return (
    'schemaVersion' in value &&
    value.schemaVersion === 1 &&
    'updatedAt' in value &&
    typeof value.updatedAt === 'string' &&
    'profile' in value &&
    isPersonalProfile(value.profile) &&
    (!('careers' in value) || isCareerList(value.careers)) &&
    (!('summary' in value) || typeof value.summary === 'string') &&
    (!('skills' in value) || isSkillList(value.skills)) &&
    (!('layout' in value) || isDocumentLayout(value.layout))
  )
}
