const fs = require('fs');

/**
 * Remove a temporary uploaded file from disk without throwing if missing.
 */
const cleanupTempFile = (filePath) => {
  if (!filePath) return;
  fs.unlink(filePath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Failed to remove temp file:', err.message);
    }
  });
};

module.exports = { cleanupTempFile };
