"use client";

import { Check, Copy, Smartphone } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import type { Currency, Locale } from "@/lib/types";

type TokenRow = { currency: string; created_at: string; last_used_at: string | null };

const copy = {
  en: {
    title: "Apple Pay auto-logging",
    intro: "Every Apple Pay tap on your iPhone is saved to the ledger as an expense, with the category guessed from the merchant.",
    demo: "Not available in demo mode.",
    migration: "Run supabase/migrations/0020_shortcut_tokens.sql in the Supabase SQL Editor first.",
    create: "Create key",
    regenerate: "Create a new key",
    revoke: "Turn off",
    active: "On",
    lastUsed: "Last logged",
    never: "not yet",
    keyOnce: "Copy this key now. It is shown only once; if you lose it, create a new one.",
    localhost: "You are on localhost, which your iPhone cannot reach. Open the deployed site to copy the address.",
    steps: "Set up the iPhone Shortcut",
    step1: "Open Shortcuts → Automation → + → Wallet.",
    step2: "Pick your cards, choose “Run Immediately”, then Next → New Blank Automation.",
    step3: "Add “Get Contents of URL” and set:",
    url: "URL",
    method: "Method: POST",
    header: "Headers: add Authorization with the value",
    body: "Request Body: JSON, add two Text fields — amount = Shortcut Input › Amount, merchant = Shortcut Input › Merchant.",
    step4: "Optional: add “Get Dictionary Value” (key message, from Contents of URL) and “Show Notification” to see what was logged.",
    step5: "Tap Apple Pay once to test; the expense appears in the ledger.",
    copied: "Copied",
    copyLabel: "Copy",
    revokeConfirm: "Turn off Apple Pay auto-logging? The Shortcut will stop working until you create a new key.",
  },
  zh: {
    title: "Apple Pay 自動記帳",
    intro: "iPhone 每刷一次 Apple Pay，就自動記一筆支出到記帳，分類依商家名稱自動判斷。",
    demo: "示範模式無法使用。",
    migration: "請先在 Supabase SQL Editor 執行 supabase/migrations/0020_shortcut_tokens.sql。",
    create: "產生金鑰",
    regenerate: "重新產生金鑰",
    revoke: "停用",
    active: "已啟用",
    lastUsed: "上次記帳",
    never: "尚未使用",
    keyOnce: "請現在就複製這組金鑰，它只會顯示這一次；弄丟了就重新產生一組。",
    localhost: "你現在在 localhost，iPhone 連不到。請到正式網站複製網址。",
    steps: "設定 iPhone 捷徑",
    step1: "打開「捷徑」App →「自動化」→ 右上「+」→ 選「錢包」。",
    step2: "選要觸發的卡片，選「立即執行」，按「下一步」→「新增空白自動化」。",
    step3: "加入動作「取得 URL 的內容」，設定：",
    url: "URL",
    method: "方法：POST",
    header: "標頭：新增 Authorization，值為",
    body: "請求本文：JSON，新增兩個「文字」欄位 —— amount ＝ 捷徑輸入 › 金額，merchant ＝ 捷徑輸入 › 商家。",
    step4: "（選用）再加「取得字典值」（鍵 message，來源是 URL 的內容）和「顯示通知」，刷完就會跳出記了什麼。",
    step5: "用 Apple Pay 刷一次測試，記帳頁就會出現這筆支出。",
    copied: "已複製",
    copyLabel: "複製",
    revokeConfirm: "要停用 Apple Pay 自動記帳嗎？停用後捷徑會失效，要重新產生金鑰才能再用。",
  },
} as const;

function randomKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return `chb_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function CopyRow({ label, value, copyLabel, copiedLabel }: { label?: string; value: string; copyLabel: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-1.5 flex items-center gap-2">
      {label && <span className="shrink-0 text-xs text-titanium">{label}</span>}
      <code className="min-w-0 flex-1 truncate rounded-lg bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs text-ink">{value}</code>
      <button
        aria-label={copyLabel}
        className="focus-ring inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs text-titanium hover:text-ink"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        }}
        type="button"
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        {copied ? copiedLabel : copyLabel}
      </button>
    </div>
  );
}

export function ApplePayAutoLog({ demo, ledgerCurrency, locale, userId }: { demo: boolean; ledgerCurrency: Currency; locale: Locale; userId: string }) {
  const c = locale === "zh" ? copy.zh : copy.en;
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [row, setRow] = useState<TokenRow | null>(null);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => setOrigin(window.location.origin), []);

  const load = useCallback(async () => {
    if (demo || !supabase || !userId) return;
    const { data, error: loadError } = await supabase
      .from("shortcut_tokens")
      .select("currency, created_at, last_used_at")
      .maybeSingle();
    if (loadError) {
      setError(loadError.message.includes("shortcut_tokens") ? c.migration : loadError.message);
      return;
    }
    setRow(data as TokenRow | null);
  }, [c.migration, demo, supabase, userId]);

  useEffect(() => {
    load();
  }, [load]);

  // A bare "$" from Shortcuts is read in the ledger currency, so keep the key's copy in step.
  useEffect(() => {
    if (!supabase || !row || row.currency === ledgerCurrency) return;
    supabase.from("shortcut_tokens").update({ currency: ledgerCurrency }).eq("user_id", userId)
      .then(({ error: updateError }) => {
        if (!updateError) setRow((current) => current && { ...current, currency: ledgerCurrency });
      });
  }, [ledgerCurrency, row, supabase, userId]);

  async function createKey() {
    if (!supabase) return;
    setBusy(true);
    setError("");
    const next = randomKey();
    const { error: saveError } = await supabase.from("shortcut_tokens").upsert({
      user_id: userId,
      token_hash: await sha256Hex(next),
      currency: ledgerCurrency,
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      created_at: new Date().toISOString(),
      last_used_at: null,
    }, { onConflict: "user_id" });
    setBusy(false);
    if (saveError) {
      setError(saveError.message.includes("shortcut_tokens") ? c.migration : saveError.message);
      return;
    }
    setKey(next);
    await load();
  }

  async function revokeKey() {
    if (!supabase || !window.confirm(c.revokeConfirm)) return;
    setBusy(true);
    const { error: deleteError } = await supabase.from("shortcut_tokens").delete().eq("user_id", userId);
    setBusy(false);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setKey("");
    setRow(null);
  }

  const endpoint = `${origin}/api/shortcuts/expense`;
  const isLocal = /localhost|127\.0\.0\.1/.test(origin);

  return (
    <section className="glass-panel apple-card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Smartphone size={20} style={{ color: "var(--accent)" }} />
          <h3 className="text-xl font-semibold text-ink">{c.title}</h3>
        </div>
        {row && <span className="rounded-full bg-mint/10 px-2.5 py-1 text-xs font-semibold text-mint">{c.active}</span>}
      </div>
      <p className="text-sm leading-6 text-titanium">{c.intro}</p>

      {demo ? (
        <p className="mt-4 text-sm text-titanium">{c.demo}</p>
      ) : (
        <>
          {error && <p className="mt-4 rounded-xl border border-rose/25 bg-rose/10 p-3 text-sm text-rose">{error}</p>}
          {row && (
            <p className="mt-3 text-xs text-titanium">
              {c.lastUsed}: {row.last_used_at ? new Date(row.last_used_at).toLocaleString(locale === "zh" ? "zh-TW" : "en-US") : c.never}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="primary-button focus-ring min-h-10 rounded-full px-4 text-sm font-semibold disabled:opacity-50" disabled={busy} onClick={createKey} type="button">
              {row ? c.regenerate : c.create}
            </button>
            {row && (
              <button className="focus-ring min-h-10 rounded-full border border-line px-4 text-sm text-titanium hover:text-rose disabled:opacity-50" disabled={busy} onClick={revokeKey} type="button">
                {c.revoke}
              </button>
            )}
          </div>

          {key && (
            <div className="mt-4 space-y-4 rounded-2xl border border-[var(--accent)] bg-[var(--accent-soft)] p-4">
              <p className="text-sm font-semibold text-ink">{c.keyOnce}</p>
              {isLocal && <p className="text-xs text-amber">{c.localhost}</p>}
              <div>
                <p className="text-sm font-semibold text-ink">{c.steps}</p>
                <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm leading-6 text-titanium">
                  <li>{c.step1}</li>
                  <li>{c.step2}</li>
                  <li>
                    {c.step3}
                    <CopyRow copiedLabel={c.copied} copyLabel={c.copyLabel} label={c.url} value={endpoint} />
                    <p className="mt-1.5">{c.method}</p>
                    <p className="mt-1.5">{c.header}</p>
                    <CopyRow copiedLabel={c.copied} copyLabel={c.copyLabel} value={`Bearer ${key}`} />
                    <p className="mt-1.5">{c.body}</p>
                  </li>
                  <li>{c.step4}</li>
                  <li>{c.step5}</li>
                </ol>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
