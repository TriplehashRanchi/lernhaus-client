# Astrohealer Prammit: Google Play launch pack

App id: `in.triplehash.astrohealer` · EAS profile: `astrohealer-store` · Site: https://learn.astrohealerprammit.com

## 1. Before you start (blockers)

| # | What | Why |
|---|---|---|
| 1 | **Organization developer account** (Play Console, $25 one-time) | Needs a D-U-N-S number, the business's legal name/address, a business website and a verified phone and email. Takes days to weeks. |
| 2 | **Use an organization account, not a personal one** | New *personal* accounts must run a closed test with 12 testers for 14 days before Production. Organization accounts are exempt (check the current rule in Play Console when you register). |
| 3 | **Buy buttons inside the app** | Removed, see section 6. Do not release build 3 or older: it still has them. |
| 4 | **Policy pages are DRAFTS** | `customers/astrohealer/policies.js` says "TO CONFIRM WITH CUSTOMER". Get the customer's sign-off before submitting the privacy URL. |

## 2. Build the app bundle (.aab)

```bash
cd mobile
npm install
eas build --platform android --profile astrohealer-store
```

First build asks to generate an Android keystore: answer yes and let EAS keep it. Download a backup with `eas credentials`.
`autoIncrement` is on, so every build gets a new versionCode.

## 3. Upload to Play

First release **must be uploaded by hand**: Play Console > Testing > Internal testing > Create release > upload the .aab from expo.dev.
After that, `eas submit --platform android --profile astrohealer-store` works once you add a Google service account key
(Play Console > Setup > API access; save as `mobile/play-service-account.json`, it is git-ignored, or upload it to expo.dev).
The profile already sends to the `internal` track as a draft.

## 4. Store listing (copy and paste)

Assets are in this folder: `icon-512.png`, `feature-graphic-1024x500.png`.
**Screenshots:** you still need 2 to 8 phone screenshots (min 320 px, max 3840 px, 16:9 or 9:16). Take them from the built app: Home, Courses, a lesson, Community, Certificates.

- **App name (30):** Astrohealer Prammit
- **Short description (80):** Learn Vedic astrology, Vastu and numerology with video courses.
- **Category:** Education · **Tags:** Education, Learning · **Contact email:** astrohealerprammit@gmail.com
- **Website:** https://learn.astrohealerprammit.com
- **Privacy policy URL:** https://learn.astrohealerprammit.com/privacy

**Full description:**

```
Astrohealer Prammit is the learning app for students of Astrohealer Prammit's academy.

Learn traditional Vedic sciences, step by step:
• Watch video, audio, PDF and text lessons
• Pick up where you left off, with progress tracking
• Ask questions on any chapter and get answers from your teacher
• Join the community and live workshops
• Earn points, badges and completion certificates
• Manage your profile

Sign in with a one-time code sent to your email. No password to remember.

Courses are for learning and personal growth. They are not a substitute for medical, legal or financial advice.
```

## 5. App content declarations (Policy > App content)

- **Privacy policy:** URL above.
- **Ads:** No ads.
- **App access:** Login is needed. Give Google a reviewer account: create a real student on the site with an email you control, enrol it in one free course, and in "App access" write: *"Sign in with email: <test email>. A 6-digit code is emailed; reply-to inbox login: <how Google can read it>."* Because the code goes to an email inbox, **create a dedicated mailbox and put its password in the instructions**, otherwise review fails.
- **Content rating (IARC questionnaire):** Category "Education/Reference". Violence No, sexual content No, profanity No, drugs No, gambling No. Users can interact/share content: **Yes** (comments, Q&A, community chat). Shares location: No. Digital purchases: see section 6. Expected rating: Everyone / Teen because of user interaction.
- **Target audience:** 18 and over. Not designed for children.
- **News app:** No. **Government app:** No. **Financial features:** None. **Health features:** None.
- **User-generated content:** Declared. The app has reporting (`ReportSheet`) and moderation (`/moderation`). Mention it.
- **Account deletion:** Yes. In app: Account > Delete my account. Web URL for the form: use https://learn.astrohealerprammit.com/privacy and add a line there (see "Fix before submit" below).

### Data safety form

| Data | Collected | Shared | Purpose | Optional | Encrypted in transit |
|---|---|---|---|---|---|
| Name | Yes | No | Account, app functionality | No | Yes |
| Email address | Yes | No | Account, sign-in, communications | No | Yes |
| Phone number | Yes (if given in profile) | No | Account | Yes | Yes |
| Photos (chosen by user for messages) | Yes | No | App functionality | Yes | Yes |
| User content (comments, questions, chat) | Yes | No | App functionality | Yes | Yes |
| Purchase history | Yes | No | App functionality | No | Yes |
| App activity (progress, in-app actions) | Yes | No | App functionality, analytics | No | Yes |
| Crash logs / diagnostics | Only if Sentry is on in the app. It is not in `mobile/package.json`, so **No** | | | | |

Data is encrypted in transit: **Yes (HTTPS)**. Users can request deletion: **Yes**.
"Shared" is No because Razorpay, hosting and email vendors act as service providers. Google treats those as processing, not sharing.
Check each row against `src/lib/api.js` once before you submit.

## 6. Fix before submit (found in the code)

1. **Prices and "Buy now" in the app: done (21 Dec 2026).** The Storefront screen, its menu entries and the "Visit the website" button were removed from the app on Android and iOS. Bought courses still show in the Courses tab. The code is kept but switched off: the screen is in `src/parked/storefront.js` and the other lines are commented out, marked `STOREFRONT OFF`. Bringing it back needs a new build and a new review, and the same store rules will apply.
2. **Account deletion URL.** The Privacy page only says "write to us". Play needs a public web page or a clear instruction for deleting the account and data without the app. Add one sentence to `customers/astrohealer/policies.js` privacy text: *"You can delete your account inside the app (Account > Delete my account) or email astrohealerprammit@gmail.com from your registered email and we will delete it within 30 days."*
3. **Privacy policy mentions the website only.** Add "and our mobile app" and the photo picker (chosen photos are uploaded only when you send them in a message).
4. **Policies are drafts and the customer's legal name is unconfirmed** (`customers/astrohealer/brand.js` header comment). The developer account name must match.
5. Developer name shown on Play comes from the organization account. Use the customer's business name, or the TripleHash entity if you publish on their behalf, and say so in the contract.

## 7. Release path

1. Internal testing (you and the team, instant, no review) · 2. Closed testing (if Play asks) · 3. Production, staged rollout 20% first.
First review takes 3 to 7 days (up to 2 weeks for new accounts).
Later updates: `eas build --profile astrohealer-store` then `eas submit --profile astrohealer-store`, or upload the new .aab by hand.
