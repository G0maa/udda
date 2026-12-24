---
title: Attachments with presigned S3 uploads
track: side
---

## Goal
Let a todo carry file attachments. The browser uploads straight to object storage with a presigned URL, so the file bytes never pass through the web replicas. The API only creates a file row, hands out the URL, and confirms the upload afterwards. This keeps replicas stateless and large uploads off the Node process.

## Look at
- `server/features/files/files.registry.ts`
- `server/features/files/file-presigner.ts`
- `layers/platform/server/lib/files/storage.ts`
- `layers/platform/server/lib/files/keys.ts`

## Hints
- The platform layer owns the storage client and key layout. Your feature owns the table that links a file to a todo and the permissions around it.
- Decide when a file counts as uploaded. Think about what a row means if the browser never finishes its PUT.
- Look at how the allowed MIME types are checked and where the API message for a rejected type comes from.
- Downloads use presigned URLs too. Decide who may ask for one.

## Done when
- [ ] A todo can have attachments: a table linking todo and file, contract entries, use cases and procedures behind a permission.
- [ ] The UI uploads with a presigned PUT and shows the attachment after a reload.
- [ ] A test you wrote proves a file is stored in object storage and readable through its download URL, and that a disallowed type is refused. Run it with `pnpm test:integration`.
- [ ] You can say what happens to an orphaned row when the PUT never arrives.

## Further reading
- [AWS S3: uploading objects with presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html)
- [SeaweedFS S3 API](https://github.com/seaweedfs/seaweedfs/wiki/Amazon-S3-API)
