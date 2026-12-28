# Walk Instead

**Walk first. Decide afterward.**

A mobile web app for putting a short pause between an impulse and a decision. Start a walk or pause in place without signing in. Finish at any time, optionally save a thought or answer a check-in, then decide what to do next.

The aim is to make the pause easy to practice without the app. There are no streaks, sign-in requirements or paid features.

**Web release** · [Walk Instead v0.2](https://walk-instead-app.vercel.app/) is live. Sessions stay in this browser on this device. The [mobile beta guide](docs/MOBILE_BETA.md) describes the remaining physical-device checks and a proposed voluntary pilot.

If you already have the home-screen app, open it online. If the previous version stays visible, save your work, close all Walk Instead windows and reopen. In Settings, expand **Installation and offline use** (or **Add to home screen**) to check offline readiness. Keep the app installed and preserve site data to retain local history.

## Run locally

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Stop the development server before testing the production build.

## Verify the candidate

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npx playwright test
WALK_WEBKIT=1 npx playwright test
```

Playwright starts the production server on port 3000. For manual testing, run `npm start` after building. The production build uses webpack and a service worker. Verify installation and offline use on an approved HTTPS preview with real phones.

## How it works

- Next.js App Router, TypeScript, Tailwind, local fonts and Lucide icons.
- Home starts or resumes a session. The timer uses timestamps. After six hours, an unfinished session can be reviewed or left behind without counting that gap as time spent walking.
- Settings includes 5, 10, 15 and 20 minute defaults, an optional intention, installation help, export and deletion. The old `/onboarding` link redirects there.
- History uses `/session#id=…` so new session identifiers stay in the fragment. Legacy `/history?id=…` and `/history/[id]` links remain supported and can send an ID to the host.
- The browser stores records under `walk-instead:v1`. Older records without a mode are walks. The new `choiceRoom` answer stays separate from earlier `usefulPause` answers. Skipped ratings are excluded from the response count.

There is no account or cloud sync. Anyone using the same browser profile may see notes. Browser cleanup or uninstalling can erase records. Exported JSON contains plain text and must be managed separately. Use fictional data for checks.

## Privacy during testing

Use fictional notes. Keep screenshots, exports, session links, browser storage and personal details out of public issues, commits and test artifacts. An export can be read by anyone who has the file. The app cannot import it. For details on hosting metadata and older bookmarks, see Settings → Data and privacy.

## Licensing status

No project-wide open-source license has been adopted. Review access to this repository does not grant permission to use the Walk Instead name or artwork as your own brand. Existing third-party terms and rights under the hosting platform’s terms still apply.

[Third-party notices](public/third-party-notices.txt) are also available in Settings. Recheck the notices whenever shipped dependencies, fonts or icons change.
