import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createFileStorage } from './storage'

// Same values as test/support/files.ts; repeated so the platform layer stays self-contained.
const storage = createFileStorage({
  endpoint: process.env.NUXT_FILES_ENDPOINT ?? 'http://minio.localhost:59000',
  bucket: 'udda',
  region: 'us-east-1',
  accessKeyId: 'udda',
  secretAccessKey: 'udda-password',
})

describe('createFileStorage (MinIO)', () => {
  it('uploads an object and serves it through a presigned URL', async () => {
    const key = `test/${randomUUID()}.xml`
    await storage.upload(key, '<a>1</a>', 'text/xml')

    try {
      const url = await storage.createDownloadUrl(key, { fileName: 'export.xml', expiresInSeconds: 60 })
      const response = await fetch(url)

      expect(url).toContain('X-Amz-Signature=')
      expect(response.status).toBe(200)
      expect(await response.text()).toBe('<a>1</a>')
      expect(response.headers.get('content-disposition')).toBe('attachment; filename="export.xml"')
      expect(await storage.download(key)).toBe('<a>1</a>')
    }
    finally {
      await storage.delete(key)
    }
  })

  it('rejects a tampered presigned URL', async () => {
    const key = `test/${randomUUID()}.xml`
    await storage.upload(key, '<a>2</a>', 'text/xml')

    try {
      const url = await storage.createDownloadUrl(key, { fileName: 'export.xml', expiresInSeconds: 60 })
      const response = await fetch(url.replace(key, `test/${randomUUID()}.xml`))

      expect(response.status).toBe(403)
    }
    finally {
      await storage.delete(key)
    }
  })
  it('accepts a PUT to a presigned upload URL with the announced type', async () => {
    const key = `test/upload-${randomUUID()}.txt`
    const uploadUrl = await storage.createUploadUrl(key, { contentType: 'text/plain', expiresInSeconds: 60 })

    try {
      expect(new URL(uploadUrl).searchParams.get('X-Amz-SignedHeaders')).toBe('content-type;host')
      const put = await fetch(uploadUrl, { method: 'PUT', body: 'hello', headers: { 'content-type': 'text/plain' } })
      expect(put.status).toBe(200)
      expect(await storage.download(key)).toBe('hello')
    }
    finally {
      await storage.delete(key)
    }
  })

  it('rejects a PUT with another content type', async () => {
    const uploadUrl = await storage.createUploadUrl(`test/upload-${randomUUID()}.txt`, { contentType: 'text/plain', expiresInSeconds: 60 })

    const put = await fetch(uploadUrl, { method: 'PUT', body: '<b/>', headers: { 'content-type': 'text/html' } })
    expect(put.status).toBe(403)
  })

  it('rejects a PUT after the URL expired', async () => {
    const uploadUrl = await storage.createUploadUrl(`test/expired-${randomUUID()}.txt`, { contentType: 'text/plain', expiresInSeconds: 1 })
    await new Promise(resolve => setTimeout(resolve, 2000))

    const put = await fetch(uploadUrl, { method: 'PUT', body: 'late', headers: { 'content-type': 'text/plain' } })
    expect(put.status).toBe(403)
  })
})
