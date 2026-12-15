import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { dateInTimeZone, guessExpenseCategory, parseShortcutAmount } from "@/lib/apple-pay";
import { formatCurrency } from "@/lib/calculations";
import { supportedCurrencies, type Currency } from "@/lib/types";

export const runtime = "nodejs";

const categoryNames: Record<string, string> = {
  entertainment: "娛樂",
  food: "餐飲",
  health: "醫療健康",
  housing: "居住",
  other_expense: "其他支出",
  shopping: "購物",
  transport: "交通",
};

// Called by an iOS Shortcut on every Apple Pay tap, authenticated by the personal
// key from Settings rather than a session. The JSON body carries the Wallet
// trigger's "Amount" and "Merchant" as Shortcuts renders them.
// The response `message` is meant to be shown as the Shortcut's notification.
export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ message: "Auto-logging is not configured on this server." }, { status: 503 });
  }

  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) {
    return NextResponse.json({ message: "Missing key." }, { status: 401 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { data: owner, error: ownerError } = await admin
    .from("shortcut_tokens")
    .select("user_id, currency, time_zone")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (ownerError) {
    return NextResponse.json({ message: ownerError.message }, { status: 500 });
  }
  if (!owner) {
    return NextResponse.json({ message: "Key not recognised. Create a new one in Coinhabi settings." }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as { amount?: unknown; merchant?: unknown } | null;
  const ledgerCurrency = (supportedCurrencies as readonly string[]).includes(owner.currency) ? owner.currency as Currency : "TWD";
  const parsed = parseShortcutAmount(body?.amount, ledgerCurrency);
  if (!parsed || parsed.amount > 10_000_000) {
    return NextResponse.json({ message: "Could not read the amount." }, { status: 400 });
  }
  const merchant = typeof body?.merchant === "string" && body.merchant.trim()
    ? body.merchant.trim().slice(0, 80)
    : "Apple Pay";
  const category = guessExpenseCategory(merchant);

  const { error: insertError } = await admin.from("cashflow_transactions").insert({
    user_id: owner.user_id,
    transaction_type: "expense",
    amount: parsed.amount,
    currency: parsed.currency,
    category,
    description: merchant,
    transaction_date: dateInTimeZone(new Date(), owner.time_zone),
    payment_method: null,
    notes: "Apple Pay",
  });
  if (insertError) {
    return NextResponse.json({ message: insertError.message }, { status: 500 });
  }

  await admin.from("shortcut_tokens").update({ last_used_at: new Date().toISOString() }).eq("user_id", owner.user_id);

  return NextResponse.json({
    message: `已記帳 ${formatCurrency(parsed.amount, parsed.currency)} · ${merchant} · ${categoryNames[category]}`,
  });
}
