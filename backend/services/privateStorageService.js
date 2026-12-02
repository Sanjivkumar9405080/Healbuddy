const fs = require('fs');
const path = require('path');

const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');
const SAFE_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']);

/**
 * Resolve a stored relative file path strictly inside backend/uploads to block path traversal.
 */
const resolveSafeUploadPath = (storedRelPath) => {
  if (!storedRelPath || typeof storedRelPath !== 'string') return null;
  const resolved = path.resolve(UPLOADS_ROOT, storedRelPath);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) {
    return null;
  }
  return resolved;
};

/**
 * Preserve a validated uploaded document inside private per-user storage outside any public route.
 */
const moveFileToPrivateStorage = (tempPath, userId, storedFilename, subfolder = '') => {
  const safeUserDir = String(userId).replace(/[^a-zA-Z0-9_-]/g, '');
  const safeSubfolder = subfolder ? subfolder.replace(/[^a-zA-Z0-9_-]/g, '') : '';
  const safeFilename = path.basename(storedFilename);
  const privateDir = safeSubfolder
    ? path.join(UPLOADS_ROOT, 'private', safeUserDir, safeSubfolder)
    : path.join(UPLOADS_ROOT, 'private', safeUserDir);

  fs.mkdirSync(privateDir, { recursive: true });
  const destPath = path.join(privateDir, safeFilename);

  try {
    fs.renameSync(tempPath, destPath);
  } catch {
    fs.copyFileSync(tempPath, destPath);
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
  }

  return safeSubfolder
    ? path.posix.join('private', safeUserDir, safeSubfolder, safeFilename)
    : path.posix.join('private', safeUserDir, safeFilename);
};

/**
 * Stream a private file safely to an authenticated owner with strict headers.
 */
const streamPrivateFile = (res, { filePath, fileMimeType, fileOriginalName, download = false }) => {
  const safePath = resolveSafeUploadPath(filePath);
  if (!safePath || !fs.existsSync(safePath)) {
    return res.status(404).json({
      status: 'error',
      code: 'ORIGINAL_FILE_UNAVAILABLE',
      message: 'The original uploaded file is not available.'
    });
  }

  const normalizedMime = (fileMimeType || '').toLowerCase();
  const mimeType = SAFE_MIME_TYPES.has(normalizedMime) ? normalizedMime : 'application/octet-stream';
  const disposition = download ? 'attachment' : 'inline';
  const cleanName = path
    .basename(fileOriginalName || 'document')
    .replace(/["\r\n]/g, '_');

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `${disposition}; filename="${cleanName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');

  return res.sendFile(safePath);
};

module.exports = {
  UPLOADS_ROOT,
  SAFE_MIME_TYPES,
  resolveSafeUploadPath,
  moveFileToPrivateStorage,
  streamPrivateFile
};
