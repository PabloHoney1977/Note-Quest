/* Native-only bridge.
 * esbuild bundles this into www/native.js, which the build injects into the Capacitor copy of
 * index.html (see scripts/prepare-www.mjs). It is NOT part of the GitHub Pages build — on the web
 * the IAP module falls back to a local unlock. Here it exposes the RevenueCat plugin + the public
 * SDK key for this platform on window, so app.js's IAP module can drive real store purchases, and
 * the @capacitor/app plugin so app.js can handle Android's back button, and the local-notifications
 * plugin for the daily practice reminder (scheduled on the phone itself, no push server). */
import { Capacitor } from '@capacitor/core';
import { Purchases } from '@revenuecat/purchases-capacitor';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';

// RC_IOS_KEY / RC_ANDROID_KEY are replaced at build time by esbuild --define (from the env vars of
// the same names). RevenueCat gives each store its own key: `appl_…` for Apple, `goog_…` for Google.
// The typeof guards keep this safe if a define is omitted (dev builds).
const IOS_KEY = (typeof RC_IOS_KEY !== 'undefined') ? RC_IOS_KEY : '';
const ANDROID_KEY = (typeof RC_ANDROID_KEY !== 'undefined') ? RC_ANDROID_KEY : '';

if (Capacitor.isNativePlatform()) {
  window.Purchases = Purchases;
  window.CapApp = App;
  window.LocalNotifications = LocalNotifications;   // the daily practice reminder
  const key = Capacitor.getPlatform() === 'android' ? ANDROID_KEY : IOS_KEY;
  if (key) window.__RC_KEY__ = key;
}
