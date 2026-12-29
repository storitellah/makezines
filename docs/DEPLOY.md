# Deployment

MakeZines is a static site. The Cloudflare Pages project `makezines` serves it at https://makezines.com and publishes again after every push to its production branch.

| Setting | Value |
|---|---|
| Framework preset | None |
| Build command | `npm run www` |
| Output directory | `www` |
| Environment variable | `SKIP_DEPENDENCY_INSTALL` = `1` |

`npm run www` copies only the files the site needs. `_headers` sets the security headers and makes browsers check for a new version on each visit. Any other static host works the same way.

## Releasing a version

1. Change the version in `index.html` (`APP_VER` and the badge), `package.json` and the cache name in `sw.js`.
2. Add an entry to `CHANGELOG.md`.
3. Run `cd tests && node run-tests.js`.
4. Open the page in a real browser. Add a photo, apply a template, reload, turn the pages in Flip, print to a PDF.
5. Push to `main`, then check the version badge on https://makezines.com.

The service worker asks the network first and falls back to its cache, so people get a new version on their next visit and can still work offline. It never touches zines or photos, which are in IndexedDB.
