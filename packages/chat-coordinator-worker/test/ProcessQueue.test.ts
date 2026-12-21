import { afterEach, expect, jest, test } from '@jest/globals'
import { ChatStorageWorker } from '@lvce-editor/rpc-registry'
import { addPendingSessionWork, processQueue, resetProcessQueue } from '../src/parts/ProcessQueue/ProcessQueue.ts'

interface Deferred<T> {
  readonly promise: Promise<T>
  readonly resolve: (value: T) => void
}

const createDeferred = <T>(): Deferred<T> => {
  const { promise, resolve } = Promise.withResolvers<T>()
  return {
    promise,
    resolve,
  }
}

afterEach(() => {
  jest.restoreAllMocks()
  resetProcessQueue()
})

test.skip('process queue returns immediately when no session work exists', async () => {
  await expect(processQueue('missing-session')).resolves.toBeUndefined()
})

test.skip('process queue returns immediately when no newer version is pending', async () => {
  const appendEvent = jest.fn(async (_event: unknown) => undefined)
  const getEvents = jest.fn(async () => {
    return [
      {
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'handle-submit',
        value: 'Hello world',
      },
    ]
  })
  ChatStorageWorker.registerMockRpc({
    'ChatStorage.appendDebugEvent': async (_event: unknown) => undefined,
    'ChatStorage.appendEvent': appendEvent,
    'ChatStorage.getMessages': getEvents,
  })
  const realDate = Date
  const dateSpy = jest.spyOn(globalThis, 'Date').mockImplementation(() => new realDate('2026-04-19T00:00:00.000Z'))
  const randomUUIDSpy = jest.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000000')
  const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    headers: new Headers([
      ['content-type', 'application/json'],
      ['x-request-id', 'req_1'],
    ]),
    json: async () => ({
      id: 'resp_1',
      output_text: 'First answer',
      status: 'completed',
    }),
    ok: true,
    status: 200,
  } as unknown as Response)

  addPendingSessionWork({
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

  await expect(processQueue('session-1')).resolves.toBeUndefined()
  await expect(processQueue('session-1')).resolves.toBeUndefined()
  expect(fetchSpy).toHaveBeenCalledTimes(1)

  randomUUIDSpy.mockRestore()
  dateSpy.mockRestore()
})

test.skip('process queue resolves when ai loop returns an error', async () => {
  const getEvents = jest.fn(async () => {
    return [
      {
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'handle-submit',
        value: 'Hello world',
      },
    ]
  })
  const rpc = ChatStorageWorker.registerMockRpc({
    'ChatStorage.appendDebugEvent': async (_event: unknown) => undefined,
    'ChatStorage.appendEvent': async (_event: unknown) => undefined,
    'ChatStorage.getMessages': getEvents,
  })
  const realDate = Date
  const dateSpy = jest.spyOn(globalThis, 'Date').mockImplementation(() => new realDate('2026-04-19T00:00:00.000Z'))
  const randomUUIDSpy = jest.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000010')
  const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    headers: new Headers([['content-type', 'application/json']]),
    json: async () => ({
      error: {
        message: 'rate limited',
      },
    }),
    ok: false,
    status: 429,
  } as unknown as Response)

  addPendingSessionWork({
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

  await expect(processQueue('session-1')).resolves.toBeUndefined()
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
        requestId: '00000000-0000-4000-8000-000000000010',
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
        id: '00000000-0000-4000-8000-000000000010',
        message: {
          content: [
            {
              text: 'The AI request was rate limited. Please try again.',
              type: 'text',
            },
          ],
          role: 'assistant',
        },
        requestId: '00000000-0000-4000-8000-000000000010',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'message',
      },
    ],
    [
      'ChatStorage.appendEvent',
      {
        message: {
          id: '00000000-0000-4000-8000-000000000010',
          role: 'assistant',
          text: 'The AI request was rate limited. Please try again.',
        },
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'chat-message-added',
      },
    ],
    [
      'ChatStorage.appendDebugEvent',
      {
        requestId: '00000000-0000-4000-8000-000000000010',
        sessionId: 'session-1',
        size: 0,
        statusCode: 429,
        timestamp: '2026-04-19T00:00:00.000Z',
        turnId: 'turn-1',
        type: 'ai-response',
        value: {
          error: {
            message: 'rate limited',
          },
        },
      },
    ],
  ])

  randomUUIDSpy.mockRestore()
  dateSpy.mockRestore()
})

test.skip('process queue resolves only after the requested session version has been processed', async () => {
  const appendEvent = jest.fn(async (_event: unknown) => undefined)
  const getEvents = jest.fn(async () => {
    return [
      {
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'handle-submit',
        value: 'Hello world',
      },
    ]
  })
  const rpc = ChatStorageWorker.registerMockRpc({
    'ChatStorage.appendDebugEvent': async (_event: unknown) => undefined,
    'ChatStorage.appendEvent': appendEvent,
    'ChatStorage.getMessages': getEvents,
  })
  const realDate = Date
  const dateSpy = jest.spyOn(globalThis, 'Date').mockImplementation(() => new realDate('2026-04-19T00:00:00.000Z'))
  const randomUUIDSpy = jest
    .spyOn(crypto, 'randomUUID')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000001')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000002')
  const firstResponse = createDeferred<Pick<Response, 'headers' | 'json' | 'ok' | 'status'>>()
  const secondResponse = createDeferred<Pick<Response, 'headers' | 'json' | 'ok' | 'status'>>()
  const fetchSpy = jest
    .spyOn(globalThis, 'fetch')
    .mockImplementationOnce(async () => firstResponse.promise as Promise<Response>)
    .mockImplementationOnce(async () => secondResponse.promise as Promise<Response>)

  addPendingSessionWork({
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
  const firstPromise = processQueue('session-1')

  addPendingSessionWork({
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
    turnId: 'turn-2',
    url: 'https://api.openai.com/v1/responses',
  })
  const secondPromise = processQueue('session-1')

  firstResponse.resolve({
    headers: new Headers([
      ['content-type', 'application/json'],
      ['x-request-id', 'req_1'],
    ]),
    json: async () => ({
      id: 'resp_1',
      output_text: 'First answer',
      status: 'completed',
    }),
    ok: true,
    status: 200,
  })

  await expect(firstPromise).resolves.toBeUndefined()

  secondResponse.resolve({
    headers: new Headers([
      ['content-type', 'application/json'],
      ['x-request-id', 'req_2'],
    ]),
    json: async () => ({
      id: 'resp_2',
      output_text: 'Second answer',
      status: 'completed',
    }),
    ok: true,
    status: 200,
  })

  await expect(secondPromise).resolves.toBeUndefined()
  expect(fetchSpy).toHaveBeenCalledTimes(2)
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
        headers: {
          Authorization: 'Bearer [redacted]',
          'Content-Type': 'application/json',
        },
        method: 'POST',
        requestId: '00000000-0000-4000-8000-000000000001',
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
        id: '00000000-0000-4000-8000-000000000001',
        message: {
          content: [
            {
              text: 'First answer',
              type: 'text',
            },
          ],
          role: 'assistant',
        },
        requestId: '00000000-0000-4000-8000-000000000001',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'message',
      },
    ],
    [
      'ChatStorage.appendEvent',
      {
        message: {
          id: '00000000-0000-4000-8000-000000000001',
          role: 'assistant',
          text: 'First answer',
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
          'x-request-id': 'req_1',
        },
        requestId: '00000000-0000-4000-8000-000000000001',
        sessionId: 'session-1',
        size: 0,
        statusCode: 200,
        timestamp: '2026-04-19T00:00:00.000Z',
        toolCalls: [],
        turnId: 'turn-1',
        type: 'ai-response',
        value: {
          id: 'resp_1',
          output_text: 'First answer',
          status: 'completed',
        },
      },
    ],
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
        headers: {
          Authorization: 'Bearer [redacted]',
          'Content-Type': 'application/json',
        },
        method: 'POST',
        requestId: '00000000-0000-4000-8000-000000000002',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        turnId: 'turn-2',
        type: 'ai-request',
        url: 'https://api.openai.com/v1/responses',
      },
    ],
    [
      'ChatStorage.appendDebugEvent',
      {
        id: '00000000-0000-4000-8000-000000000002',
        message: {
          content: [
            {
              text: 'Second answer',
              type: 'text',
            },
          ],
          role: 'assistant',
        },
        requestId: '00000000-0000-4000-8000-000000000002',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'message',
      },
    ],
    [
      'ChatStorage.appendEvent',
      {
        message: {
          id: '00000000-0000-4000-8000-000000000002',
          role: 'assistant',
          text: 'Second answer',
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
          'x-request-id': 'req_2',
        },
        requestId: '00000000-0000-4000-8000-000000000002',
        sessionId: 'session-1',
        size: 0,
        statusCode: 200,
        timestamp: '2026-04-19T00:00:00.000Z',
        toolCalls: [],
        turnId: 'turn-2',
        type: 'ai-response',
        value: {
          id: 'resp_2',
          output_text: 'Second answer',
          status: 'completed',
        },
      },
    ],
  ])

  randomUUIDSpy.mockRestore()
  dateSpy.mockRestore()
})

test.skip('process queue requeues the same session after tool calls and resolves after the resumed ai request', async () => {
  const events: unknown[] = [
    {
      sessionId: 'session-1',
      timestamp: '2026-04-19T00:00:00.000Z',
      type: 'handle-submit',
      value: 'Hello world',
    },
    {
      requestId: 'request-0',
      sessionId: 'session-1',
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
  ]
  const appendEvent = jest.fn(async (event: unknown) => {
    events.push(event)
  })
  const appendDebugEvent = jest.fn(async (event: unknown) => {
    events.push(event)
  })
  const rpc = ChatStorageWorker.registerMockRpc({
    'ChatStorage.appendDebugEvent': appendDebugEvent,
    'ChatStorage.appendEvent': appendEvent,
    'ChatStorage.getMessages': async () => events,
  })
  const realDate = Date
  const dateSpy = jest.spyOn(globalThis, 'Date').mockImplementation(() => new realDate('2026-04-19T00:00:00.000Z'))
  const randomUUIDSpy = jest
    .spyOn(crypto, 'randomUUID')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000010')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000011')
  const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    headers: new Headers([
      ['content-type', 'application/json'],
      ['x-request-id', 'req_10'],
    ]),
    json: async () => ({
      id: 'resp_10',
      output_text: 'Tool call follow-up',
      status: 'completed',
    }),
    ok: true,
    status: 200,
  } as unknown as Response)

  addPendingSessionWork({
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

  await expect(processQueue('session-1')).resolves.toBeUndefined()

  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(rpc.invocations).toStrictEqual([
    ['ChatStorage.getMessages', 'session-1'],
    [
      'ChatStorage.appendDebugEvent',
      {
        endTime: '2026-04-19T00:00:00.000Z',
        requestId: '00000000-0000-4000-8000-000000000010',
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
        headers: {
          Authorization: 'Bearer [redacted]',
          'Content-Type': 'application/json',
        },
        method: 'POST',
        requestId: '00000000-0000-4000-8000-000000000011',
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
        id: '00000000-0000-4000-8000-000000000011',
        message: {
          content: [
            {
              text: 'Tool call follow-up',
              type: 'text',
            },
          ],
          role: 'assistant',
        },
        requestId: '00000000-0000-4000-8000-000000000011',
        sessionId: 'session-1',
        timestamp: '2026-04-19T00:00:00.000Z',
        type: 'message',
      },
    ],
    [
      'ChatStorage.appendEvent',
      {
        message: {
          id: '00000000-0000-4000-8000-000000000011',
          role: 'assistant',
          text: 'Tool call follow-up',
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
          'x-request-id': 'req_10',
        },
        requestId: '00000000-0000-4000-8000-000000000011',
        sessionId: 'session-1',
        size: 0,
        statusCode: 200,
        timestamp: '2026-04-19T00:00:00.000Z',
        toolCalls: [],
        turnId: 'turn-1',
        type: 'ai-response',
        value: {
          id: 'resp_10',
          output_text: 'Tool call follow-up',
          status: 'completed',
        },
      },
    ],
  ])

  randomUUIDSpy.mockRestore()
  dateSpy.mockRestore()
})

test('process queue sends stored history plus queued fallback turns on overlapping submits', async () => {
  const events: unknown[] = [
    {
      message: {
        role: 'user',
        text: 'user 1',
      },
      sessionId: 'session-1',
      timestamp: '2026-04-19T00:00:00.000Z',
      type: 'chat-message-added',
    },
  ]
  const appendEvent = jest.fn(async (event: unknown) => {
    events.push(event)
  })
  const getEvents = jest.fn(async () => {
    return events
  })
  const rpc = ChatStorageWorker.registerMockRpc({
    'ChatStorage.appendDebugEvent': async (_event: unknown) => undefined,
    'ChatStorage.appendEvent': appendEvent,
    'ChatStorage.getMessages': getEvents,
  })
  const realDate = Date
  const dateSpy = jest.spyOn(globalThis, 'Date').mockImplementation(() => new realDate('2026-04-19T00:00:00.000Z'))
  const randomUUIDSpy = jest
    .spyOn(crypto, 'randomUUID')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000021')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000022')
  const firstResponse = createDeferred<Pick<Response, 'headers' | 'json' | 'ok' | 'status'>>()
  const secondResponse = createDeferred<Pick<Response, 'headers' | 'json' | 'ok' | 'status'>>()
  const fetchSpy = jest
    .spyOn(globalThis, 'fetch')
    .mockImplementationOnce(async () => firstResponse.promise as Promise<Response>)
    .mockImplementationOnce(async () => secondResponse.promise as Promise<Response>)

  addPendingSessionWork({
    headers: {
      Authorization: 'Bearer test-key',
      'Content-Type': 'application/json',
    },
    maxToolCalls: 100,
    modelId: 'gpt-4.1-mini',
    providerId: 'openai',
    sessionId: 'session-1',
    systemPrompt: 'You are a helpful assistant.',
    text: [
      {
        content: [
          {
            text: 'user 1',
            type: 'input_text',
          },
        ],
        role: 'user',
      },
    ],
    tools: [],
    turnId: 'turn-1',
    url: 'https://api.openai.com/v1/responses',
  })
  const firstPromise = processQueue('session-1')

  addPendingSessionWork({
    headers: {
      Authorization: 'Bearer test-key',
      'Content-Type': 'application/json',
    },
    maxToolCalls: 100,
    modelId: 'gpt-4.1-mini',
    providerId: 'openai',
    sessionId: 'session-1',
    systemPrompt: 'You are a helpful assistant.',
    text: [
      {
        content: [
          {
            text: 'user 2',
            type: 'input_text',
          },
        ],
        role: 'user',
      },
    ],
    tools: [],
    turnId: 'turn-2',
    url: 'https://api.openai.com/v1/responses',
  })
  const secondPromise = processQueue('session-1')

  firstResponse.resolve({
    headers: new Headers([
      ['content-type', 'application/json'],
      ['x-request-id', 'req_21'],
    ]),
    json: async () => ({
      id: 'resp_21',
      output_text: 'assistant 1',
      status: 'completed',
    }),
    ok: true,
    status: 200,
  })

  await expect(firstPromise).resolves.toBeUndefined()

  secondResponse.resolve({
    headers: new Headers([
      ['content-type', 'application/json'],
      ['x-request-id', 'req_22'],
    ]),
    json: async () => ({
      id: 'resp_22',
      output_text: 'assistant 2',
      status: 'completed',
    }),
    ok: true,
    status: 200,
  })

  await expect(secondPromise).resolves.toBeUndefined()

  expect(fetchSpy).toHaveBeenCalledTimes(2)
  expect(rpc.invocations).toContainEqual([
    'ChatStorage.appendDebugEvent',
    {
      body: {
        input: [
          {
            content: 'You are a helpful assistant.',
            role: 'system',
          },
          {
            content: [
              {
                text: 'user 1',
                type: 'input_text',
              },
            ],
            role: 'user',
          },
          {
            content: [
              {
                text: 'assistant 1',
                type: 'output_text',
              },
            ],
            role: 'assistant',
          },
          {
            content: [
              {
                text: 'user 2',
                type: 'input_text',
              },
            ],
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
      requestId: '00000000-0000-4000-8000-000000000022',
      sessionId: 'session-1',
      timestamp: '2026-04-19T00:00:00.000Z',
      turnId: 'turn-2',
      type: 'ai-request',
      url: 'https://api.openai.com/v1/responses',
    },
  ])

  randomUUIDSpy.mockRestore()
  dateSpy.mockRestore()
})
