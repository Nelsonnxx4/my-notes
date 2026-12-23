# Not-lify

Not-lify is a private notes workspace for collecting ideas, finding them again, and editing them across desktop and mobile. An edit made in an open editor is stored locally first, so a brief disconnect does not interrupt writing.

## Portfolio demo

[Watch the workspace demo](docs/not-lify-demo.webm). The recording uses sample notes and a test API to show keyboard navigation, local draft storage, reconnect sync, and the mobile layout.

## What the app does

- Sign in with an emailed six-digit passcode or Google. New email accounts are created after verification.
- Create, edit, search, pin, favorite, archive, and organize notes with folders and tags.
- Attach a voice memo to a saved note. Record up to two minutes with the microphone, or choose a WebM, Ogg, MP4/M4A, MP3, or WAV file up to 5 MiB. Preview the audio and select **Save memo** to upload it.
- Use **Share note** to invite an email address with view or edit access. Recipients open the email link and sign in with the invited address. Accepted notes also appear in **Shared with me**. Owners can change or revoke access from the sharing dialog.
- Edit an existing note offline while the app is open. The status shows when the draft is saved to the device, when it is uploading, and when the server has confirmed it.
- Use keyboard-accessible note links, a command palette, mobile navigation, and Light, Dark, or System appearance.

## Architecture

| Layer | Implementation |
| --- | --- |
| Browser | React, TypeScript, Vite, Tiptap, HeroUI, and TanStack Query |
| HTTP API | Express, Zod request validation, Prisma, and PostgreSQL |
| Authentication | Redis-backed one-time codes, Resend, Google OAuth, and revocable JWT sessions |
| Draft recovery | Account-scoped IndexedDB transactions, revision-aware acknowledgment, and a serialized replay loop |

The editor commits a draft to IndexedDB before it starts the network debounce. Reconnect sends the latest queued revision. A response acknowledges only the revision it sent, so an edit made during the request remains queued. If IndexedDB is unavailable, a visible notice distinguishes the temporary in-memory draft from a durable local save. Legacy drafts with no recorded account stay in their previous store for manual recovery.

## Run locally

Use Node 24, a PostgreSQL database, and Redis. Copy `backend/.env.example` to `backend/.env` and fill in the database, Redis, and JWT settings. Email delivery also requires `RESEND_API_KEY` and a verified `AUTH_EMAIL_FROM`. Set matching Google client IDs on the frontend and backend if you use Google sign-in.

```sh
cd backend
npm ci
npm run db:generate
npm run db:push
npm run dev
```

In a separate terminal, run the frontend. The default API URL is `http://localhost:5000/api`, and Vite serves the app on port 5176.

```sh
cd frontend
npm ci
npm run dev
```

The backend exposes `/healthz` for process liveness and `/readyz` for dependency readiness.

For an existing deployment, apply `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "name" TEXT;` to PostgreSQL before deploying the updated API. Deploy the API before the frontend so the personalized Google button can submit ID credentials.

Apply [the note recovery upgrade](backend/prisma/upgrades/note-recovery.sql) before deploying the recovery API, then deploy the frontend. Deleted notes stay in Trash until restored. Text edits retain the previous title and body, including rich text and note fonts. History starts with the first edit after deployment.

Apply [the audio and collaboration upgrade](backend/prisma/upgrades/audio-and-collaboration.sql) after the recovery upgrade and before releasing the new API and frontend. PostgreSQL stores one voice memo per note and the recipient permissions. Microphone recording requires HTTPS or localhost and browser permission. Uploads, sharing, and shared editing require a connection.

### Inspect audio and collaboration

**Invitation email setup.** Apply `backend/prisma/upgrades/note-invitations.sql` after the audio and collaboration upgrade, regenerate the backend Prisma client, then deploy the API and frontend. Configure `APP_PUBLIC_URL` on the API as the recipient-facing HTTPS frontend origin. Set `RESEND_API_KEY` and `AUTH_EMAIL_FROM` to a sending key and an address on your verified Resend domain. Restart the API after changing these settings. Invitations include HTML and plain text and use the same sender as passcodes. The verification template setting applies only to passcodes.

Set `RESEND_INVITATION_TEMPLATE_ID` on the API to use a published Resend invitation template. Set its subject in Resend and define three string variables: `sender_email`, `permission` (`view` or `edit`), and `invite_url` (the Open note button destination). Leaving the template ID empty uses the built-in invitation email.

Grant access sends an invitation. Existing accounts receive access immediately. New recipients appear as pending until they open the link and verify the invited email. The owner can change the role, resend the email, or remove access. If delivery fails, the saved grant remains available for a resend.

1. Sign in with two accounts in separate browser profiles. In the owner's profile, open a saved note, add a voice memo, close the dialog, and reopen it to play the saved audio.
2. Share the note with the second account as **Can view**. Open **Shared with me** in the second profile and play the memo. Change the role to **Can edit** and select **Refresh** on the shared note.
3. Start editing in the second profile. Save a title or text change in the owner's profile, then save the second profile's draft. Review the newer version, combine the edits, and save again. The owner can inspect the earlier versions in **History**.
4. Remove the recipient in **Share note**. Refresh the recipient's page to verify access has ended. Moving a note to Trash also suspends shared access until the owner restores it.

To rehearse database recovery, build the backend, set `TEST_DATABASE_URL` to a disposable PostgreSQL server with permission to create databases, and run `node scripts/test-note-recovery.cjs` from `backend`. Put matching PostgreSQL client tools on PATH. The drill creates a source and destination, exercises two concurrent writers, dumps the source, restores into the empty destination, checks the recovered rows, and removes the test databases. Configure scheduled backups and retention separately on the production database host.

## Test and verify

| Suite | Command | Coverage |
| --- | --- | --- |
| Frontend | `cd frontend && npm test -- --run` | UI behavior, preferences, session changes, and queue revisions |
| Backend | `cd backend && npm test` | HTTP routes and business logic |
| Browser | `cd frontend && npm run test:e2e` | Desktop Chromium and mobile WebKit, with deterministic API fixtures |
| Backend integration | `cd backend && npm run test:integration` | Real PostgreSQL and Redis, with a captured test inbox |

Run `npx playwright install chromium webkit` from `frontend` before the first browser run. `npm run test:e2e:ui` opens the interactive runner, and `npx playwright show-report` opens the last HTML report.

For backend integration tests, point `TEST_DATABASE_URL` and `TEST_REDIS_URL` at disposable services. Push the schema to that test database using its URL as `DIRECT_URL`. The [Quality workflow](.github/workflows/quality.yml) provisions both services and retains browser failure screenshots and traces.

Before publishing a live preview, run the sign-in flow with an authorized staging inbox and a staging Google OAuth account. Keep those credentials in deployment secrets.
