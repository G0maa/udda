/** JSON:API error document. */
export interface JsonApiErrorContent {
  code: string
  status: string
  detail?: string
  meta?: unknown
}

export class JsonApiError extends Error {
  constructor(readonly status: number, readonly errors: JsonApiErrorContent[]) {
    super()
  }
}

/** Domain errors extend these: `readonly code = '…'`, `readonly meta = …`, `super(detail)`. */
export abstract class ApiError extends Error {
  abstract readonly status: string
  abstract readonly code: string
  abstract readonly meta: unknown

  constructor(readonly detail?: string) {
    super(detail)
    this.name = new.target.name
  }

  toJsonApiError(): JsonApiError {
    return new JsonApiError(Number(this.status), [{ code: this.code, detail: this.detail, status: this.status, meta: this.meta }])
  }
}

export abstract class BadRequestApiError extends ApiError {
  readonly status = '400'
}

export abstract class UnauthorizedApiError extends ApiError {
  readonly status = '401'
}

export abstract class ForbiddenApiError extends ApiError {
  readonly status = '403'
}

export abstract class NotFoundApiError extends ApiError {
  readonly status = '404'
}

export abstract class ConflictApiError extends ApiError {
  readonly status = '409'
}

export class UnauthenticatedError extends UnauthorizedApiError {
  readonly code = 'unauthenticated'
  readonly meta = undefined

  constructor(detail = 'Authentication required') {
    super(detail)
  }
}

export class ForbiddenError extends ForbiddenApiError {
  readonly code = 'forbidden'
  readonly meta = undefined

  constructor(detail = 'Forbidden') {
    super(detail)
  }
}
