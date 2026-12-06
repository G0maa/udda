import { AwsClient } from 'aws4fetch'

export interface FileStorageOptions {
  /** Same URL for the app and the browser (presigned URLs are signed for this host). */
  endpoint: string
  bucket: string
  region: string
  accessKeyId: string
  secretAccessKey: string
}

export interface FileStorage {
  upload(key: string, body: string | Uint8Array<ArrayBuffer>, contentType: string): Promise<void>
  download(key: string): Promise<string>
  delete(key: string): Promise<void>
  createDownloadUrl(key: string, options: { fileName: string, expiresInSeconds: number }): Promise<string>
  createUploadUrl(key: string, options: { contentType: string, expiresInSeconds: number }): Promise<string>
}

/** S3 (path-style, works with SeaweedFS) through signed fetch. */
export function createFileStorage(options: FileStorageOptions): FileStorage {
  const client = new AwsClient({
    accessKeyId: options.accessKeyId,
    secretAccessKey: options.secretAccessKey,
    region: options.region,
    service: 's3',
  })
  const objectUrl = (key: string) =>
    `${options.endpoint.replace(/\/$/, '')}/${options.bucket}/${key.split('/').map(encodeURIComponent).join('/')}`

  async function send(key: string, init: RequestInit): Promise<Response> {
    const response = await client.fetch(objectUrl(key), init)

    if (!response.ok) {
      throw new Error(`S3 ${init.method ?? 'GET'} ${key} failed: ${response.status} ${await response.text()}`)
    }

    return response
  }

  return {
    async upload(key, body, contentType) {
      await send(key, { method: 'PUT', body, headers: { 'content-type': contentType } })
    },
    async download(key) {
      return (await send(key, { method: 'GET' })).text()
    },
    async delete(key) {
      await send(key, { method: 'DELETE' })
    },
    async createDownloadUrl(key, { fileName, expiresInSeconds }) {
      const url = new URL(objectUrl(key))
      url.searchParams.set('X-Amz-Expires', String(expiresInSeconds))
      url.searchParams.set('response-content-disposition', `attachment; filename="${fileName}"`)
      const signed = await client.sign(url.toString(), { method: 'GET', aws: { signQuery: true } })

      return signed.url
    },
    async createUploadUrl(key, { contentType, expiresInSeconds }) {
      const url = new URL(objectUrl(key))
      url.searchParams.set('X-Amz-Expires', String(expiresInSeconds))
      // content-type is signed, so the browser must send the type it announced to the API. aws4fetch never signs
      // content-type unless `allHeaders` is set.
      const signed = await client.sign(url.toString(), { method: 'PUT', headers: { 'content-type': contentType }, aws: { signQuery: true, allHeaders: true } })

      return signed.url
    },
  }
}
