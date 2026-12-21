import { confirmFileUploadContract } from './use-cases/confirm-file-upload/confirm-file-upload.contract'
import { createFileContract } from './use-cases/create-file/create-file.contract'
import { downloadFileContract } from './use-cases/download-file/download-file.contract'

export const fileContract = {
  create: createFileContract,
  confirmUpload: confirmFileUploadContract,
  download: downloadFileContract,
}
