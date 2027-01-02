import { Capacitor } from "@capacitor/core";
import { buildCardReminders } from "@/lib/card-reminders";
import { settingsCopy } from "@/lib/settings-copy";
import type { Debt, Locale } from "@/lib/types";

/** On-device credit card reminders: free, no server, and a no-op outside the native app. */

export async function requestNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    return (await LocalNotifications.requestPermissions()).display === "granted";
  } catch {
    return false;
  }
}

// One at a time: overlapping runs could leave a deleted card's reminders behind.
let queue: Promise<void> = Promise.resolve();

/** Replaces every pending reminder with ones built from the current cards. */
export function syncCardReminders(debts: Debt[], locale: Locale, enabled: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  queue = queue.then(async () => {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const { notifications: pending } = await LocalNotifications.getPending();
    if (pending.length) await LocalNotifications.cancel({ notifications: pending.map(({ id }) => ({ id })) });
    if (!enabled) return;
    const cards = debts.filter((debt) => debt.is_active && debt.debt_type === "credit_card");
    const notifications = buildCardReminders(cards, new Date(), settingsCopy[locale].reminder)
      .map(({ at, body, title }, index) => ({ body, id: index + 1, schedule: { at }, title }));
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  }).catch(() => {
    // Best effort: a failed reminder must not break the app.
  });
}
