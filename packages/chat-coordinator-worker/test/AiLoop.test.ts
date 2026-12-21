import { afterEach, expect, jest, test } from '@jest/globals'
import { ChatStorageWorker } from '@lvce-editor/rpc-registry'
import { aiLoop } from '../src/parts/AiLoop/AiLoop.ts'

afterEach(() => {
  jest.restoreAllMocks()
})

test.skip('ai loop returns success and appends the ai response event', async () => {
  const rpc = ChatStorageWorker.registerMockRpc({
    'ChatStorage.appendDebugEvent': async () => undefined,
    'ChatStorage.appendEvent': async () => undefined,
    'ChatStorage.getMessages': async (sessionId: string) => [
      {
        sessionId,
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'handle-submit',
        value: 'Hello world',
      },
    ],
  })
  const realDate = Date
  const dateSpy = jest.spyOn(globalThis, 'Date').mockImplementation(() => new realDate('2026-04-19T00:00:00.000Z'))
  const randomUUIDSpy = jest.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000000')
  const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    headers: new Headers([
      ['content-type', 'application/json'],
      ['x-request-id', 'req_123'],
    ]),
    json: async () => ({
      id: 'resp_1',
      output_text: 'Hello from assistant',
      status: 'completed',
    }),
    ok: true,
    status: 200,
  } as unknown as Response)

  const result = await aiLoop({
    headers: {
      Authorization: 'Bearer test-key',
      'Content-Type': 'application/json',
    },
    maxToolCalls: 100,
    modelId: 'gpt-4.1-mini',
    providerId: 'openai',
    sessionId: 'session-1',
    systemPrompt: 'You are a helpful assistant.',
    text: 'Hello world',
    tools: [],
    turnId: 'turn-1',
    url: 'https://api.openai.com/v1/responses',
  })

  expect(result).toStrictEqual({
    type: 'success',
  })
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(rpc.invocations).toStrictEqual([
    ['ChatStorage.getMessages', 'session-1'],
    [
      'ChatStorage.appendDebugEvent',
      {
        body: {
          input: [
            {
              content: 'You are a helpful assistant.',
              role: 'system',
            },
            {
              content: 'Hello world',
              role: 'user',
            },
          ],
          max_tool_calls: 100,
          model: 'gpt-4.1-mini',
          tool_choice: 'auto',
          tools: [],
        },
        headers: {
          Authorization: 'Bearer [redacted]',
          'Content-Type': 'application/json',
        },
        method: 'POST',
        requestId: '00000000-0000-4000-8000-000000000000',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        turnId: 'turn-1',
        type: 'ai-request',
        url: 'https://api.openai.com/v1/responses',
      },
    ],
    [
      'ChatStorage.appendDebugEvent',
      {
        id: '00000000-0000-4000-8000-000000000000',
        message: {
          content: [
            {
              text: 'Hello from assistant',
              type: 'text',
            },
          ],
          role: 'assistant',
        },
        requestId: '00000000-0000-4000-8000-000000000000',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'message',
      },
    ],
    [
      'ChatStorage.appendEvent',
      {
        message: {
          id: '00000000-0000-4000-8000-000000000000',
          role: 'assistant',
          text: 'Hello from assistant',
        },
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'chat-message-added',
      },
    ],
    [
      'ChatStorage.appendDebugEvent',
      {
        headers: {
          'content-type': 'application/json',
          'x-request-id': 'req_123',
        },
        requestId: '00000000-0000-4000-8000-000000000000',
        sessionId: 'session-1',
        size: 0,
        statusCode: 200,
        timestamp: '2026-04-19T00:00:00.000Z',
        toolCalls: [],
        turnId: 'turn-1',
        type: 'ai-response',
        value: {
          id: 'resp_1',
          output_text: 'Hello from assistant',
          status: 'completed',
        },
      },
    ],
  ])

  randomUUIDSpy.mockRestore()
  dateSpy.mockRestore()
})

test.skip('ai loop returns reschedule after executing tool calls', async () => {
  const rpc = ChatStorageWorker.registerMockRpc({
    'ChatStorage.appendDebugEvent': async () => undefined,
    'ChatStorage.appendEvent': async () => undefined,
    'ChatStorage.getMessages': async (sessionId: string) => [
      {
        sessionId,
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'handle-submit',
        value: 'Hello world',
      },
      {
        requestId: 'request-0',
        sessionId,
        size: 0,
        timestamp: '2026-04-19T00:00:00.000Z',
        toolCalls: [{ args: { query: 'status' }, id: 'tool_1' }],
        turnId: 'turn-1',
        type: 'ai-response',
        value: {
          id: 'resp_0',
          status: 'completed',
        },
      },
    ],
  })
  const realDate = Date
  const dateSpy = jest.spyOn(globalThis, 'Date').mockImplementation(() => new realDate('2026-04-19T00:00:00.000Z'))
  const randomUUIDSpy = jest.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000001')
  const fetchSpy = jest.spyOn(globalThis, 'fetch')

  const result = await aiLoop({
    headers: {},
    maxToolCalls: 100,
    modelId: 'gpt-4.1-mini',
    providerId: 'openai',
    sessionId: 'session-1',
    systemPrompt: 'You are a helpful assistant.',
    text: 'Hello world',
    tools: [],
    turnId: 'turn-1',
    url: 'https://api.openai.com/v1/responses',
  })

  expect(result).toStrictEqual({
    type: 'reschedule',
  })
  expect(fetchSpy).not.toHaveBeenCalled()
  expect(rpc.invocations).toStrictEqual([
    ['ChatStorage.getMessages', 'session-1'],
    [
      'ChatStorage.appendDebugEvent',
      {
        endTime: '2026-04-19T00:00:00.000Z',
        requestId: '00000000-0000-4000-8000-000000000001',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        toolCallResults: [
          {
            type: 'success',
            value: {
              query: 'status',
            },
          },
        ],
        turnId: 'turn-1',
        type: 'tool-calls-finished',
      },
    ],
  ])

  randomUUIDSpy.mockRestore()
  dateSpy.mockRestore()
})

test.skip('ai loop returns reschedule when ai response contains tool calls', async () => {
  const rpc = ChatStorageWorker.registerMockRpc({
    'ChatStorage.appendDebugEvent': async () => undefined,
    'ChatStorage.appendEvent': async () => undefined,
    'ChatStorage.getMessages': async (sessionId: string) => [
      {
        sessionId,
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'handle-submit',
        value: 'Hello world',
      },
    ],
  })
  const realDate = Date
  const dateSpy = jest.spyOn(globalThis, 'Date').mockImplementation(() => new realDate('2026-04-19T00:00:00.000Z'))
  const randomUUIDSpy = jest.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000002')
  const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    headers: new Headers([
      ['content-type', 'application/json'],
      ['x-request-id', 'req_124'],
    ]),
    json: async () => ({
      id: 'resp_2',
      output: [
        {
          arguments: '{"query":"status"}',
          call_id: 'tool_1',
          type: 'function_call',
        },
      ],
      status: 'completed',
    }),
    ok: true,
    status: 200,
  } as unknown as Response)

  const result = await aiLoop({
    headers: {},
    maxToolCalls: 100,
    modelId: 'gpt-4.1-mini',
    providerId: 'openai',
    sessionId: 'session-1',
    systemPrompt: 'You are a helpful assistant.',
    text: 'Hello world',
    tools: [],
    turnId: 'turn-1',
    url: 'https://api.openai.com/v1/responses',
  })

  expect(result).toStrictEqual({
    type: 'reschedule',
  })
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(rpc.invocations).toStrictEqual([
    ['ChatStorage.getMessages', 'session-1'],
    [
      'ChatStorage.appendDebugEvent',
      {
        body: {
          input: [
            {
              content: 'You are a helpful assistant.',
              role: 'system',
            },
            {
              content: 'Hello world',
              role: 'user',
            },
          ],
          model: 'gpt-4.1-mini',
        },
        headers: {},
        method: 'POST',
        requestId: '00000000-0000-4000-8000-000000000002',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        turnId: 'turn-1',
        type: 'ai-request',
        url: 'https://api.openai.com/v1/responses',
      },
    ],
    [
      'ChatStorage.appendDebugEvent',
      {
        headers: {
          'content-type': 'application/json',
          'x-request-id': 'req_124',
        },
        requestId: '00000000-0000-4000-8000-000000000002',
        sessionId: 'session-1',
        size: 0,
        statusCode: 200,
        timestamp: '2026-04-19T00:00:00.000Z',
        toolCalls: [
          {
            args: {
              query: 'status',
            },
            id: 'tool_1',
          },
        ],
        turnId: 'turn-1',
        type: 'ai-response',
        value: {
          id: 'resp_2',
          output: [
            {
              arguments: '{"query":"status"}',
              call_id: 'tool_1',
              type: 'function_call',
            },
          ],
          status: 'completed',
        },
      },
    ],
    ['ChatStorage.getMessages', 'session-1'],
    [
      'ChatStorage.appendDebugEvent',
      {
        endTime: '2026-04-19T00:00:00.000Z',
        requestId: '00000000-0000-4000-8000-000000000002',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        toolCallResults: [
          {
            type: 'success',
            value: {
              query: 'status',
            },
          },
        ],
        turnId: 'turn-1',
        type: 'tool-calls-finished',
      },
    ],
  ])

  randomUUIDSpy.mockRestore()
  dateSpy.mockRestore()
})
