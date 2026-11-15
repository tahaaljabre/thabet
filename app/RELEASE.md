# Windows release

1. Update `package.json` and `package-lock.json` to the same version.
2. Update the translated release notes in `renderer/js/pages/settings/template-sections/assistant.js` and both locale files.
3. Run `npm run verify` and `npm audit --omit=dev`.
4. Set `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` in the release environment. Do not commit the certificate or password.
5. Run `npm run build:release`. This build fails if signing is unavailable.
6. Check the installer's Authenticode signature and install it on a clean Windows profile before distributing it.
7. Retain the previous signed installer and a tested database backup until the new release is confirmed. If an update fails, reinstall the previous version and restore the matching backup when required by database changes.

The in-app updater requires a valid Authenticode signature from the same certificate as the installed executable. When migrating from an unsigned release or rotating the signing certificate, distribute the new signed installer through a trusted channel and verify its signature before installing it manually.

`npm run build` remains available for local unsigned builds. The app update folder must contain only installers intended for distribution; do not publish an unsigned local build there.
