export const TEST_FILE_STORAGE = {
  endpoint: process.env.NUXT_FILES_ENDPOINT ?? 'http://minio.localhost:59000',
  bucket: 'udda',
  region: 'us-east-1',
  accessKeyId: 'udda',
  secretAccessKey: 'udda-password',
}
