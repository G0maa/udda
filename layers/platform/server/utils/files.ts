import { createFileStorage, type FileStorage } from '../lib/files/storage'

let storage: FileStorage | undefined

export function useFileStorage(): FileStorage {
  if (storage === undefined) {
    const { files } = useRuntimeConfig()
    storage = createFileStorage({
      endpoint: files.endpoint,
      bucket: files.bucket,
      region: files.region,
      accessKeyId: files.accessKeyId,
      secretAccessKey: files.secretAccessKey,
    })
  }

  return storage
}
