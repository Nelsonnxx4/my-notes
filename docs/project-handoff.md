# Not-lify project handoff

## Approved roadmap

Work through these phases in order. The numbers match the original proposal.

| Phase | Scope |
| --- | --- |
| 1. Reliability and invitations | Finish live invitation delivery and recipient verification, fix intermittent mobile voice recording, and add regression tests for both flows. |
| 2. Reminders and notifications | Add one-time and recurring reminders for notes and tasks, snoozing, upcoming and overdue lists, and browser and email notifications. Calendar views and calendar integrations are out of scope. |
| 5. AI assistant and voice transcription | Add writing assistance in the editor and transcribe voice memos into editable text. |

**Under consideration** — A desktop app for quick capture and native reminders. Desktop development awaits a separate decision.

## Where we stopped

The local implementation now includes the reminder migration, alert settings, a reminder email worker, Gemini writing assistance and OpenAI voice memo transcription. See the [setup and deployment instructions](../README.md#account-preferences-and-signed-in-devices). Apply the reminder and preference upgrades before enabling this API revision. Set `GEMINI_API_KEY` for writing and `OPENAI_API_KEY` for transcription on the server. Provider calls in tests use simulated responses. Verify both providers and delivery with approved test data before release.

Recording now waits briefly for a nonempty audio chunk and distinguishes missing input from an oversized file. Test microphone permissions and short recordings on physical phones before release.

### Previous release checks

The invitation changes build on commit `d7c6167`, which added voice memos and shared-note editing permissions. They cover email invitations, recipient sign-in, share-dialog feedback, and editor and palette updates.

The Prisma client was regenerated and both apps built. All 13 backend unit tests, 17 frontend unit tests, and 10 audio and collaboration browser tests passed. Desktop Chromium and mobile WebKit covered signed-out recipients following the invitation link through passcode verification. Viewers could read the note, and editors could save a title change using the test API. An earlier local check covered the Resend request and built-in email fallback.

The local follow-up uses one Resend sender for passcodes and invitations, configured with `AUTH_EMAIL_FROM`. All 16 backend unit tests and all nine PostgreSQL and Redis integration tests passed, including invitation delivery failure, retry, and acceptance with the verified recipient. These tests used a captured inbox. On 24 December 2026, Render showed API commit `23081f6` live. The readiness endpoint returned 503 and then 200 on retry. The public frontend served the invitation route. Production schema, template publication, delivery and recipient verification remain unconfirmed.

The 24 December local check applied the invitation upgrade twice to a disposable PostgreSQL 18 database created without the invitation model. Prisma reported no schema differences. Both builds, 33 unit tests and nine PostgreSQL and Redis integration tests passed. Desktop and mobile Chrome emulation passed the invitation scenarios. The separate mobile recording test intermittently failed to produce a playback preview.

## Resume with the invitation email

The [invitation HTML](not-lify-invitation.html) uses the three variables sent by the API. Preview both permission values (`view` and `edit`) before publishing. Leave `RESEND_INVITATION_TEMPLATE_ID` empty to use the built-in email until the template is published. The built-in email still requires the Resend key, verified sender and public app URL.

1. Open the [Resend invitation template](https://resend.com/templates/77d21200-2dd9-4b20-9280-07986cb6c475/editor). Set a subject such as **A note was shared with you on Not-lify**. Define the string variables `sender_email`, `permission`, and `invite_url`. Use `invite_url` as the **Open note** button destination and publish the template.
2. On the backend, set `RESEND_INVITATION_TEMPLATE_ID=77d21200-2dd9-4b20-9280-07986cb6c475`. Verify that `RESEND_API_KEY` is configured, `AUTH_EMAIL_FROM` belongs to a verified sending domain, and `APP_PUBLIC_URL` points to the public HTTPS frontend.
3. Check the deployment database for `note_invitations` and its unique constraint on `(note_id, email)`. If missing, verify the audio and collaboration upgrade first, then apply `backend/prisma/upgrades/note-invitations.sql`. Restart the API after changing email settings.
4. Grant access to a second inbox you control. Open the email, follow **Open note**, and sign in with the invited address. Verify that **Can view** gives read access and **Can edit** allows a saved change.
