# AcademyPilot student app

Expo (React Native) app for students. It talks to the website's mobile API (`/api/mobile/v1`).

## Run it

1. Start the website (`npm run dev` in the repo root). Make sure the phone and PC are on the same Wi-Fi.
2. Create `mobile/.env.local` (not committed):

   ```
   EXPO_PUBLIC_API_URL=http://<your-pc-lan-ip>:3000
   ```

   Never put secrets in `EXPO_PUBLIC_*` values: they are bundled into the app.
3. In `mobile/`: `npm install`, then `npx expo start`.
4. Open **Expo Go** on the phone and scan the QR code.

Purchases happen on the website only; the app has no prices or buy buttons.
