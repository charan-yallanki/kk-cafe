# KK CAFÉ

A responsive, full-stack canteen ordering application built with React, Vite, Firebase, Firestore, Firebase Functions and Razorpay.

## Spark-plan mode

This deployment intentionally uses Firebase Spark-compatible services:

- Firebase Hosting
- Firebase Authentication
- Cloud Firestore
- No Cloud Functions
- Cash payment only

Razorpay online checkout, secret webhooks, and server-side payment verification require Blaze billing and are intentionally unavailable until upgraded.

## Local setup

1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and enter Firebase web configuration.
4. Run `npm run dev`.
5. Install backend dependencies with `npm install --prefix functions`.
6. Start Firebase emulators with `firebase emulators:start`.

Install Firebase CLI if needed:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
```

Update `.firebaserc` and never commit real secrets or service-account JSON files.

## Firebase setup

Enable:

- Authentication (Email/Password)
- Cloud Firestore
- Firebase Hosting
- Cloud Functions
- Cloud Storage

Deploy rules and indexes:

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage:rules
firebase deploy --only functions
firebase deploy --only hosting
```

Set Razorpay secrets with Firebase Secret Manager:

```bash
firebase functions:secrets:set RAZORPAY_KEY_SECRET
firebase functions:secrets:set RAZORPAY_WEBHOOK_SECRET
```

The frontend `.env.local` may contain only Firebase public web configuration and Razorpay public key ID. Never place secrets in `VITE_*` variables.

## GitHub deployment

Add these GitHub repository secrets:

- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT`

Pushing to `main` builds and deploys the frontend and functions through `.github/workflows/deploy.yml`.

## Security

- Firestore writes are blocked for ordinary clients where server-side validation is required.
- Orders are created through transactional Firebase Functions.
- Item prices and availability are read during the order transaction.
- Time-slot dine-in and takeaway bookings are incremented atomically.
- Duplicate submissions are prevented with an idempotency key.
- Roles should be stored as Firebase custom claims (`role: student|admin|kitchen`).
- Admission authorization should be maintained in a restricted `students` collection.

## Testing

Run `npm test` for frontend tests and `npm run build` for type/build verification.

Firebase emulator tests should cover concurrent slot reservations, duplicate order keys, cancellation capacity release, role authorization and Razorpay signature verification.
