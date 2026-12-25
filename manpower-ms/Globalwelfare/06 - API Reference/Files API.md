# Files API

See [[Documents and Verification]] for the user action and business purpose, and [[Requests and Permissions]] for session, CSRF and standard errors. Path parameters appear in the headings. The source links include the server router and relevant client entry points. Envelope fields describe the top-level response; use the handler for its nested projections.

## POST `/api/files`

Store private bytes and return file metadata. An optional `?profileFor=<candidateId>` requires a JPEG or PNG MIME type and matching signature. The server versions a PROFILE_PHOTO for that candidate. Candidate and application reads project only the current photo file ID in the candidate documents array.

**Access** · Authenticated CEO or STAFF.

**Input** · Nonempty raw bytes, Content-Type and x-file-name headers. JSON response data contains id, originalFileName, mimeType and fileSize.

**Prisma delegates directly referenced** · `storedFile`, `candidate`, `candidateDocument`.

**Success envelope** · `201 {data}`.

**Handler restrictions** · 400 Upload a file.

Client files referencing this path · `web/src/lib/api.ts`.

Handler in `api/src/routes/files.ts`, line 16.

## GET `/api/files/:id`

Download a file after checking role and business links.

**Access** · Authenticated CEO or STAFF.

**Prisma delegates directly referenced** · `storedFile`.

**Success** · File attachment with the original filename. Access also requires the link check described in [[Documents and Verification]].

**Handler restrictions** · 404 File not found. 403 You cannot access this file.

Client files referencing this path · `web/src/lib/api.ts`.

Handler in `api/src/routes/files.ts`, line 48.

## Source references

[files.ts](<../../api/src/routes/files.ts>) · [api.ts](<../../web/src/lib/api.ts>)
