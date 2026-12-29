import { Redirect } from "expo-router";

// iPhone has no Storefront (see forPhone in src/lib/auth.js): this file is used instead of StorefrontPage.js in the iOS app.
export default function StorefrontPage() {
  return <Redirect href="/courses" />;
}
