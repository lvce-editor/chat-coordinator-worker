interface ToolCallSuccessResult {
  readonly callId: string
  readonly type: 'success'
  readonly value: unknown
}

interface ToolCallErrorResult {
  readonly callId: string
  readonly error: unknown
  readonly type: 'error'
}

export type ToolCallResult = ToolCallSuccessResult | ToolCallErrorResult
