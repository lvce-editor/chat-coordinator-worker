interface NetworkRequestSuccessResult {
  data: unknown
  headers: Readonly<Record<string, string>>
  size: number
  statusCode: number
  type: 'success'
}

interface NetworkRequestErrorResult {
  error: unknown
  headers: Readonly<Record<string, string>>
  size: number
  statusCode: number
  type: 'error'
}

export type NetworkRequestResult = NetworkRequestErrorResult | NetworkRequestSuccessResult
