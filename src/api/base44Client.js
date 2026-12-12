import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';
import { canUseNativeSignIn, nativeLogin } from '@/lib/nativeApp';

const { appId, serverUrl, token, functionsVersion } = appParams;

//Create a client with authentication required
export const base44 = createClient({
  appId,
  serverUrl,
  token,
  functionsVersion,
  requiresAuth: false
});

// In the iPhone app, sign-in runs in Apple's in-app sign-in sheet instead of leaving the
// app's web view (see lib/nativeApp.js). Every "sign in" in the app goes through
// redirectToLogin, so this one wrapper covers them all. On the website nothing changes.
const webRedirectToLogin = base44.auth.redirectToLogin.bind(base44.auth);
let signInOpen = false;
base44.auth.redirectToLogin = (nextUrl) => {
  if (!canUseNativeSignIn()) return webRedirectToLogin(nextUrl);
  if (signInOpen) return;
  signInOpen = true;
  const next = nextUrl ? new URL(nextUrl, window.location.origin).href : window.location.href;
  nativeLogin()
    .then((token) => {
      if (!token) return;
      base44.auth.setToken(token, true);
      window.location.assign(next);
    })
    .catch((err) => {
      console.error("Sign-in failed", err);
      window.alert(err?.message || "Sign-in failed. Please try again.");
    })
    .finally(() => {
      signInOpen = false;
    });
};
