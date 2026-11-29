export interface JsonApiErrorItem {
  code: string
  status: string
  detail?: string
  source?: { pointer: string }
}

export interface JsonApiErrorBody {
  errors: JsonApiErrorItem[]
}

export function isJsonApiErrorBody(value: unknown): value is JsonApiErrorBody {
  if (typeof value !== 'object' || value === null || !('errors' in value) || !Array.isArray(value.errors)) {
    return false
  }

  return value.errors.length > 0 && value.errors.every(item =>
    typeof item === 'object' && item !== null && typeof item.code === 'string' && typeof item.status === 'string',
  )
}
