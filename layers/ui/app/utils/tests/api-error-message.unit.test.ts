import { describe, expect, it } from 'vitest'
import { decodeJsonApiError } from '../../../../platform/app/utils/json-api-error'
import { apiErrorMessage } from '../api-error-message'

describe('apiErrorMessage', () => {
  it('reads the detail of an error decoded by the API client', () => {
    const error = decodeJsonApiError({ errors: [{ code: 'validation_error', status: '400', detail: 'Invalid phone number' }] }, { status: 400 })

    expect(apiErrorMessage(error)).toBe('Invalid phone number')
  })

  it('returns null for other errors', () => {
    expect(apiErrorMessage(new Error('Failed to fetch'))).toBeNull()
    expect(apiErrorMessage(null)).toBeNull()
  })
})
