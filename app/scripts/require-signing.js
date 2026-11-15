const { existsSync } = require('fs');

const certificate = process.env.WIN_CSC_LINK || process.env.CSC_LINK;
const password = process.env.WIN_CSC_KEY_PASSWORD || process.env.CSC_KEY_PASSWORD;

if (!certificate || !password) {
  console.error('Release signing requires WIN_CSC_LINK and WIN_CSC_KEY_PASSWORD (or CSC_LINK and CSC_KEY_PASSWORD).');
  process.exit(1);
}

if (!/^https?:\/\//i.test(certificate) && !/^file:\/\//i.test(certificate) && !existsSync(certificate)) {
  // A base64 certificate is also accepted by electron-builder.
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(certificate)) {
    console.error('The signing certificate location is invalid.');
    process.exit(1);
  }
}
