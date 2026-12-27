# Walk Instead

**Walk first. Decide afterward.**

A mobile web app for putting a short pause between an impulse and a decision. Start a walk or pause in place without signing in. Finish at any time, optionally save a thought or answer a check-in, then decide what to do next.

**Stage** · Candidate for private testing. See the [mobile beta guide](docs/MOBILE_BETA.md) for physical-device checks, consent and evaluation. This guide proposes a test. Sharing a build, inviting people and releasing publicly each require approval.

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
- History opens details at `/history?id=…`. Older `/history/[id]` links remain supported.
- The browser stores records under `walk-instead:v1`. Older records without a mode are walks. The new `choiceRoom` answer stays separate from earlier `usefulPause` answers. Skipped ratings are excluded from the response count.

There is no account or cloud sync. Anyone using the same browser profile may see notes. Browser cleanup or uninstalling can erase records. Exported JSON contains plain text and must be managed separately. Use fictional data for checks.
