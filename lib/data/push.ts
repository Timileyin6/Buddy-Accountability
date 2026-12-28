/**
 * Web push on this device (browser only).
 *
 * - startPush(): registers the service worker (public/sw.js) and, if notifications are already
 *   allowed, saves this device's push address again (it can change). Never asks anything.
 * - askForPush(): asks the browser's "Allow notifications?" question. Called only from a tap
 *   (adding a task, or switching a notification toggle on), because iPhone requires that and
 *   asking on first load is bad manners. On iPhone it works only in the app added to the Home
 *   Screen; elsewhere PushManager is missing and nothing happens.
 */
import { removePushSubscription, savePushSubscription } from "./notifications-db";

const ASKED_KEY = "buddy.push-asked";

export type PushSupport = "unsupported" | "default" | "granted" | "denied";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return "unsupported";
  return Notification.permission;
}

/** The VAPID public key as the bytes pushManager.subscribe wants. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

async function subscribeAndSave(userId: string): Promise<void> {
  const reg = await registration();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
    }));
  await savePushSubscription(userId, sub.toJSON());
}

/** When the app opens (signed in). */
export async function startPush(userId: string): Promise<void> {
  try {
    const support = pushSupport();
    if (support === "unsupported") return;
    if (support === "granted") await subscribeAndSave(userId);
    else await registration();
  } catch (e) {
    console.error(e);
  }
}

/**
 * Asks for permission, then subscribes. `once`: ask only if this device was never asked
 * from here before (used after adding a task, so it doesn't ask every time).
 * Must be called straight from a tap, before any `await`.
 */
export function askForPush(userId: string, { once = false } = {}): void {
  if (pushSupport() !== "default") return;
  if (once) {
    if (localStorage.getItem(ASKED_KEY)) return;
    localStorage.setItem(ASKED_KEY, "1");
  }
  Notification.requestPermission()
    .then((answer) => (answer === "granted" ? subscribeAndSave(userId) : undefined))
    .catch((e) => console.error(e));
}

/** On sign out: stop pushes to this device for this account. */
export async function stopPush(): Promise<void> {
  try {
    if (pushSupport() === "unsupported") return;
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await removePushSubscription(sub.endpoint);
    await sub.unsubscribe();
  } catch (e) {
    console.error(e);
  }
}
