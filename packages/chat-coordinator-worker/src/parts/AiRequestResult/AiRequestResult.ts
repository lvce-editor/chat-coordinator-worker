type AiRequestSuccessResult = {
  readonly data: unknown
  readonly headers: Readonly<Record<string, string>>
  readonly size: number
  readonly statusCode: number
  readonly type: 'success'
}

type AiRequestErrorResult = {
  readonly error: unknown
  readonly size: number
  readonly statusCode: number
  readonly type: 'error'
}

export type AiRequestResult = AiRequestSuccessResult | AiRequestErrorResult
