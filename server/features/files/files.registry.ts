import { confirmFileUploadProcedure } from './use-cases/confirm-file-upload/confirm-file-upload.procedure'
import { createFileProcedure } from './use-cases/create-file/create-file.procedure'
import { downloadFileProcedure } from './use-cases/download-file/download-file.procedure'

export const fileRouter = {
  create: createFileProcedure,
  confirmUpload: confirmFileUploadProcedure,
  download: downloadFileProcedure,
}
