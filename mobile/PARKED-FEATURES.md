# Features switched off for the app stores

Switched off on 21 December 2026 so the first App Store and Google Play reviews have nothing to do with buying in the
app. The code is all kept. Whole pages are in `src/parked/` (outside `src/app`, so they are not in the build). Smaller
pieces are commented out where they were, each with the marker below.

The website is not affected: storefront, affiliate pages and purchase history still work there. Students still see all
their courses in the app's **Courses** tab.

| Marker to search for | What it was | Parked page | Commented lines in |
|---|---|---|---|
| ~~`STOREFRONT OFF`~~ | **Back on since 23 December 2026 on Android only. Off on iPhone since 29 December 2026 (`src/components/StorefrontPage.ios.js`, `forPhone` in `src/lib/auth.js`).** Storefront: prices, "Buy now", opens the website | `src/components/StorefrontPage.js`, opened by `(tabs)/storefront.js` | uncommented in `(tabs)/_layout.js`, `(tabs)/menu.js`, `(tabs)/courses.js` |
| `AFFILIATE OFF` | Affiliate: referral links, sales, commission, bank and UPI details | `affiliate.js`, `affiliate-payment.js` | `(tabs)/_layout.js`, `(tabs)/menu.js`, `account.js` |
| `PURCHASES OFF` | Purchase history: amounts paid, coupons, payment IDs | `purchases.js` | `account.js` |
| `SHARE OFF` | "Share the app" (it shared the website's address, where courses are sold) | none | `account.js` |
| `BELL OFF` | Notifications bell (it was always empty) | none | `src/components/HeaderActions.js` |
| COMMENTS AND Q&A (iPhone only, since 29 December 2026) | Comments under a lesson, and the lesson's Q&A tab: they have no Report or Block yet, which Apple asks for | none: `LessonComments.ios.js`, `LessonQnA.ios.js` and `QuestionPage.ios.js` in `src/components/lesson/` replace them | the Q&A tab in `lesson/[id].js` (`Platform.OS`) |

The commented lines are in `src/app/(app)/` unless the path says otherwise.

## Bring one back

1. Move its page from `src/parked/` back:
   - `storefront.js` to `src/app/(app)/(tabs)/`
   - `affiliate.js`, `affiliate-payment.js`, `purchases.js` to `src/app/(app)/`
2. Search `src` for its marker and uncomment those lines. For Storefront and Affiliate, also restore the full
   `const { ... } = useAuth()` line kept in the comment beside it.
3. Remove the marker comment at the top of the moved page.
4. Run `npx expo export --platform android --platform ios` to check it compiles, then build and send for review.

## Before bringing back anything that sells

- Turn it on only in a new version that goes through review. Do not switch it on remotely in an approved app: both
  stores treat hidden features as a serious violation and can close the developer account.
- Prices and "Buy now" for digital courses need Apple In-App Purchase and Google Play Billing, or a programme from
  that store that allows outside payment in the country. Check the current rules first.
- `BELL OFF` should come back only with real notifications.

## Wording changed at the same time (no need to undo)

- Empty Courses, Messages and Workshops pages, and the delete-account sheet: no longer say "buy" or "bought".
- "Help & support" in My account now opens an email to the school (`supportEmail` in `src/brand.js`).
