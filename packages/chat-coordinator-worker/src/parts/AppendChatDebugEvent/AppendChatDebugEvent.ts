import { ChatStorageWorker } from '@lvce-editor/rpc-registry'

export const appendChatDebugEvent = async (event: unknown): Promise<void> => {
  await ChatStorageWorker.invoke('ChatStorage.appendDebugEvent', event)
}
