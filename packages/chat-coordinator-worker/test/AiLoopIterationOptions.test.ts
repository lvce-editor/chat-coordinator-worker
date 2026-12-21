import { expect, test } from '@jest/globals'
import type { AiLoopIterationOptions } from '../src/parts/AiLoopIterationOptions/AiLoopIterationOptions.ts'

test('AiLoopIterationOptions type is importable', () => {
  const options: AiLoopIterationOptions = {
    headers: {},
    maxToolCalls: 100,
    modelId: 'gpt-5-mini',
    providerId: 'openai',
    sessionId: 'session-1',
    systemPrompt: 'You are a helpful assistant.',
    text: 'hello',
    toolCallResults: [],
    toolCalls: [],
    tools: [],
    turnId: 'turn-1',
    url: 'https://api.openai.com/v1/responses',
  }

  expect(options).toStrictEqual({
    headers: {},
    maxToolCalls: 100,
    modelId: 'gpt-5-mini',
    providerId: 'openai',
    sessionId: 'session-1',
    systemPrompt: 'You are a helpful assistant.',
    text: 'hello',
    toolCallResults: [],
    toolCalls: [],
    tools: [],
    turnId: 'turn-1',
    url: 'https://api.openai.com/v1/responses',
  })
})
