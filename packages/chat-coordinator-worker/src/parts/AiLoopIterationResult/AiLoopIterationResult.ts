import type { ToolCall } from '../ToolCall/ToolCall.ts'
import type { ToolCallResult } from '../ToolCallResult/ToolCallResult.ts'

interface AiLoopIterationSuccessResult {
  readonly data: unknown
  readonly toolCallResults: readonly ToolCallResult[]
  readonly toolCalls: readonly ToolCall<unknown>[]
  readonly type: 'success'
}

interface AiLoopIterationErrorResult {
  readonly error: unknown
  readonly type: 'error'
}

export type AiLoopIterationResult = AiLoopIterationSuccessResult | AiLoopIterationErrorResult
