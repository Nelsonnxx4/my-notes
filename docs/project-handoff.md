# Not-lify project handoff

## Where we stopped

The invitation changes build on commit `d7c6167`, which added voice memos and shared-note editing permissions. They cover email invitations, recipient sign-in, share-dialog feedback, and editor and palette updates.

The Prisma client was regenerated and both apps built. All 13 backend unit tests, 17 frontend unit tests, and 10 audio and collaboration browser tests passed. Desktop Chromium and mobile WebKit covered signed-out recipients following the invitation link through passcode verification. Viewers could read the note, and editors could save a title change using the test API. An earlier local check covered the Resend request and built-in email fallback.

The local follow-up uses one Resend sender for passcodes and invitations, configured with `AUTH_EMAIL_FROM`. All 16 backend unit tests and all nine PostgreSQL and Redis integration tests passed, including invitation delivery failure, retry, and acceptance with the verified recipient. These tests used a captured inbox. Live template publication, deployment, delivery to a controlled inbox, and recipient verification against the deployed API are pending.

## Resume with the invitation email

1. Open the [Resend invitation template](https://resend.com/templates/77d21200-2dd9-4b20-9280-07986cb6c475/editor). Set a subject such as **A note was shared with you on Not-lify**. Define the string variables `sender_email`, `permission`, and `invite_url`. Use `invite_url` as the **Open note** button destination and publish the template.
2. On the backend, set `RESEND_INVITATION_TEMPLATE_ID=77d21200-2dd9-4b20-9280-07986cb6c475`. Verify that `RESEND_API_KEY` is configured, `AUTH_EMAIL_FROM` belongs to a verified sending domain, and `APP_PUBLIC_URL` points to the public HTTPS frontend.
3. Apply `backend/prisma/upgrades/note-invitations.sql` to the deployment database after the audio and collaboration upgrade, regenerate the Prisma client during the backend build, then deploy the API and frontend.
4. Grant access to a second inbox you control. Open the email, follow **Open note**, and sign in with the invited address. Verify that **Can view** gives read access and **Can edit** allows a saved change.
