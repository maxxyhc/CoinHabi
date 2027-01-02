"use client";

import { queueFlowActivity } from "@/lib/flow-activity";
import { ChartsView } from "@/components/charts-view";
import { CashRiver } from "@/components/cash-river";
import { Envelopes } from "@/components/envelopes";
import type { BudgetItem } from "@/lib/envelopes";
import { DeskStyleSwitch, LedgerDesk } from "@/components/ledger-desk";
import { deskCopy, deskStyles, type DeskStyle } from "@/lib/ledger-desk-copy";
import { financialCopy } from "@/components/financial-summary-copy";
import { FxStatus, fxCopy } from "@/components/fx-status";
import { FX_CACHE_KEY, parseFxCache } from "@/lib/market/fx";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  LineChart as LineChartIcon,
  Languages,
  LayoutDashboard,
  ListChecks,
  LogOut,
  ReceiptText,
  RefreshCw,
  Settings,
  WalletCards,
} from "lucide-react";
import { SettingsPage } from "@/components/settings-page";
import clsx from "clsx";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import { HoldingsRecord, localToday } from "@/components/holdings-record";
import { ThemeToggle } from "@/components/theme-toggle";
import { MobilePortfolioApp } from "@/components/mobile-portfolio-app";
import { StampAlbum } from "@/components/stamp-album";
import { FinanceView } from "@/components/finance-view";
import { HealthReport } from "@/components/health-report";
import { EarningsCalendar } from "@/components/earnings-calendar";
import { DesktopHome } from "@/components/desktop-home";
import {
  getQuantityDecreaseHelp,
} from "@/components/investment-ledger";
import { MoneyProvider } from "@/components/money-context";
import { SaveToast } from "@/components/ledger-ui";
import { createLedgerMoney, createMoney, type MoneyFmt } from "@/lib/money";
import { createDemoData } from "@/lib/demo-data";
import { BiometricLock } from "@/components/biometric-lock";
import { authenticate, isBiometricAvailable, isNativePlatform } from "@/lib/biometric";
import { dateForDay } from "@/lib/card-reminders";
import { requestNotificationPermission, syncCardReminders } from "@/lib/notifications";
import { hapticSuccess, tapMedium } from "@/lib/haptics";
import {
  aggregateHoldingsForOverview,
  currencySymbols,
  enrichHoldings,
  getInvestmentPerformance,
  getPortfolioTotals,
  resolveAssetType,
  resolveGainCalculationMode,
} from "@/lib/calculations";
import { localDateKey } from "@/lib/payment-schedule";
import { AppLoader } from "@/components/app-loader";
import { getDictionary, isLocale, localeNames, localeOrder, tx } from "@/lib/i18n";
import { supportedCurrencies, totalBudgetCategory } from "@/lib/types";
import type { CashflowTransaction, CashflowTransactionInput, CashflowType, Currency, Debt, DebtInput, EnrichedHolding, Holding, HoldingInput, InvestmentSaleInput, InvestmentTransaction, Locale, MarketResponse, MonthlyBudget, RecurringExpense, RecurringExpenseInput } from "@/lib/types";

type Tab = "dashboard" | "holdings" | "quantities" | "cashflow" | "financialHealth" | "charts" | "analysis" | "earnings" | "settings";


const emptyForm: HoldingInput = {
  asset_type: "stock",
  symbol: "",
  name: "",
  quantity: "",
  average_cost: "",
  break_even_price: "",
  gain_calculation_mode: "average_cost",
  cost_currency: "USD",
  market_data_id: null,
  market_code: null,
  exchange_code: null,
  quote_currency: "USD",
  lot_size: 1,
  cost_known: true,
};

const marketCacheKey = (userId: string) => `coinhabi.market.v1:${userId}`;

const emptyCashflowForm: CashflowTransactionInput = {
  transaction_type: "expense",
  amount: "",
  currency: "USD",
  category: "food",
  description: "",
  transaction_date: new Date().toISOString().slice(0, 10),
  payment_method: "",
  notes: "",
};

const emptyRecurringForm: RecurringExpenseInput = {
  name: "",
  amount: "",
  currency: "USD",
  category: "subscription",
  frequency: "monthly",
  next_due_date: new Date().toISOString().slice(0, 10),
  payment_method: "",
  is_active: true,
  is_subscription: true,
  usage_status: "active",
  reminder_days: "3",
  notes: "",
};

const emptyDebtForm: DebtInput = {
  name: "",
  debt_type: "credit_card",
  original_principal: "",
  remaining_principal: "",
  currency: "USD",
  interest_rate: "",
  minimum_payment: "",
  next_payment_date: new Date().toISOString().slice(0, 10),
  lender: "",
  is_active: true,
  notes: "",
};

const cashflowCategories: Record<CashflowType, Array<{ id: string; en: string; zh: string }>> = {
  income: [
    { id: "salary", en: "Salary", zh: "薪資" },
    { id: "bonus", en: "Bonus", zh: "獎金" },
    { id: "side_income", en: "Side income", zh: "副業收入" },
    { id: "investment_income", en: "Investment income", zh: "投資收入" },
    { id: "other_income", en: "Other income", zh: "其他收入" },
  ],
  expense: [
    { id: "food", en: "Food", zh: "餐飲" },
    { id: "transport", en: "Transport", zh: "交通" },
    { id: "housing", en: "Housing", zh: "居住" },
    { id: "shopping", en: "Shopping", zh: "購物" },
    { id: "entertainment", en: "Entertainment", zh: "娛樂" },
    { id: "health", en: "Health", zh: "醫療健康" },
    { id: "education", en: "Education", zh: "教育" },
    { id: "investment", en: "Investment", zh: "投資投入" },
    { id: "other_expense", en: "Other expense", zh: "其他支出" },
  ],
};

function normalizePaymentMethod(value: string | null | undefined) {
  const normalized = value?.trim().toLowerCase() ?? "";
  if (!normalized) return "";
  if (normalized.includes("card")) return "Credit card";
  if (normalized.includes("cash")) return "Cash";
  if (normalized.includes("transfer") || normalized.includes("bank") || normalized.includes("debit")) return "Transfer";
  return "";
}



export function PortfolioApp({ demo = false }: { demo?: boolean }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [mobileLayout, setMobileLayout] = useState<boolean | null>(null);
  const [locale, setLocale] = useState<Locale>("zh");
  const t = getDictionary(locale);
  const [userEmail, setUserEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [cashflowTransactions, setCashflowTransactions] = useState<CashflowTransaction[]>([]);
  const [investmentTransactions, setInvestmentTransactions] = useState<InvestmentTransaction[]>([]);
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [monthlyBudgets, setMonthlyBudgets] = useState<MonthlyBudget[]>([]);
  const [fxRefreshFailed, setFxRefreshFailed] = useState(false);
  const [market, setMarket] = useState<MarketResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<HoldingInput>(emptyForm);
  const [cashflowForm, setCashflowForm] = useState<CashflowTransactionInput>(emptyCashflowForm);
  const [recurringForm, setRecurringForm] = useState<RecurringExpenseInput>(emptyRecurringForm);
  const [debtForm, setDebtForm] = useState<DebtInput>(emptyDebtForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCashflowId, setEditingCashflowId] = useState<string | null>(null);
  const [editingRecurringId, setEditingRecurringId] = useState<string | null>(null);
  const [editingDebtId, setEditingDebtId] = useState<string | null>(null);
  const [sellingHolding, setSellingHolding] = useState<EnrichedHolding | null>(null);
  const [portfolioName, setPortfolioName] = useState("");
  const [displayCurrency, setDisplayCurrency] = useState<Currency>("USD");
  // The ledger keeps its own currency so switching the portfolio display currency never rewrites expense entry.
  const [ledgerCurrencyPref, setLedgerCurrencyPref] = useState<Currency | null>(null);
  const ledgerCurrency = ledgerCurrencyPref ?? displayCurrency;
  const [notice, setNotice] = useState("");
  const [savingCashflow, setSavingCashflow] = useState(false);
  const savingCashflowRef = useRef(false);
  const savingBillRef = useRef(false);
  const [savingHolding, setSavingHolding] = useState(false);
  const savingHoldingRef = useRef(false);
  const [biometricLock, setBiometricLock] = useState(false);
  const [nativePlatform, setNativePlatform] = useState(false);
  const [cardReminders, setCardReminders] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const priceRequestId = useRef(0);

  useEffect(() => {
    document.documentElement.lang = {
      en: "en",
      es: "es",
      ja: "ja",
      ko: "ko",
      zh: "zh-Hant",
    }[locale];
  }, [locale]);

  useEffect(() => {
    isBiometricAvailable().then(setBiometricAvailable);
    setBiometricLock(window.localStorage.getItem("biometricLock") === "on");
    setNativePlatform(isNativePlatform());
    setCardReminders(window.localStorage.getItem("cardReminders") === "on");
  }, []);

  async function changeBiometricLock(next: boolean) {
    if (next) {
      const ok = await authenticate(tx(locale, "Confirm to enable Face ID lock"));
      if (!ok) return;
    }
    setBiometricLock(next);
    window.localStorage.setItem("biometricLock", next ? "on" : "off");
  }

  /** False when the phone refuses notifications. */
  async function changeCardReminders(next: boolean) {
    if (next && !(await requestNotificationPermission())) return false;
    setCardReminders(next);
    window.localStorage.setItem("cardReminders", next ? "on" : "off");
    return true;
  }

  useEffect(() => {
    // Until the debts are in, an empty list would wipe the reminders already set.
    if (demo || loading) return;
    syncCardReminders(debts, locale, cardReminders);
  }, [cardReminders, debts, demo, loading, locale]);

  const applyDefaultFormCurrency = useCallback((nextCurrency: Currency) => {
    if (!editingCashflowId) setCashflowForm((current) => ({ ...current, currency: nextCurrency }));
    if (!editingRecurringId) setRecurringForm((current) => ({ ...current, currency: nextCurrency }));
    if (!editingDebtId) setDebtForm((current) => ({ ...current, currency: nextCurrency }));
  }, [editingCashflowId, editingDebtId, editingRecurringId]);

  const applyDefaultFormCurrencyRef = useRef(applyDefaultFormCurrency);
  applyDefaultFormCurrencyRef.current = applyDefaultFormCurrency;
  useEffect(() => {
    applyDefaultFormCurrencyRef.current(ledgerCurrency);
  }, [ledgerCurrency]);

  useEffect(() => {
    if (!userId) return;
    const stored = window.localStorage.getItem(`ledgerCurrency:${userId}`);
    setLedgerCurrencyPref(stored && (supportedCurrencies as readonly string[]).includes(stored) ? stored as Currency : null);
  }, [userId]);

  async function changeLedgerCurrency(nextCurrency: Currency) {
    setLedgerCurrencyPref(nextCurrency);
    window.localStorage.setItem(`ledgerCurrency:${userId}`, nextCurrency);
    if (demo || !supabase || !userId) return;
    const { error: settingsError } = await supabase
      .from("user_settings")
      .upsert({ ledger_currency: nextCurrency, user_id: userId }, { onConflict: "user_id" });
    if (settingsError) {
      setError(settingsError.message.includes("ledger_currency")
        ? "Please run supabase/migrations/0022_ledger_currency.sql in Supabase SQL Editor."
        : settingsError.message);
    }
  }

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function changeDisplayCurrency(nextCurrency: Currency) {
    if (!ledgerCurrencyPref && userId) changeLedgerCurrency(displayCurrency);
    setDisplayCurrency(nextCurrency);
    window.localStorage.setItem(demo ? "displayCurrency:demo" : `displayCurrency:${userId}`, nextCurrency);

    if (demo) {
      return;
    }

    if (!supabase || !userId) return;
    const { error: settingsError } = await supabase
      .from("user_settings")
      .upsert({ display_currency: nextCurrency, user_id: userId }, { onConflict: "user_id" });
    if (settingsError) {
      setError(settingsError.message.includes("display_currency")
        ? "Please run supabase/migrations/0012_display_currency.sql in Supabase SQL Editor."
        : settingsError.message);
    }
  }

  const money = useMemo<MoneyFmt>(
    () => createMoney(displayCurrency, market?.fx ?? 1 / 32),
    [displayCurrency, market],
  );
  const ledgerMoney = useMemo<MoneyFmt>(
    () => createLedgerMoney(ledgerCurrency, market?.fx ?? 1 / 32),
    [ledgerCurrency, market],
  );

  async function changePortfolioName(nextName: string) {
    const trimmed = nextName.trim().slice(0, 12);
    setPortfolioName(trimmed);

    if (demo) {
      if (trimmed) {
        window.localStorage.setItem("portfolioName", trimmed);
      } else {
        window.localStorage.removeItem("portfolioName");
      }
      return;
    }

    if (!supabase || !userId) return;
    const { error: settingsError } = await supabase
      .from("user_settings")
      .upsert({ portfolio_name: trimmed, user_id: userId }, { onConflict: "user_id" });
    if (settingsError) {
      setError(settingsError.message.includes("user_settings")
        ? "Please run supabase/migrations/0010_user_settings.sql in Supabase SQL Editor."
        : settingsError.message);
    }
  }

  useEffect(() => {
    const storedLocale = window.localStorage.getItem("locale");
    if (isLocale(storedLocale)) {
      setLocale(storedLocale);
    }
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 1023px)");
    const updateLayout = () => setMobileLayout(query.matches);
    updateLayout();
    query.addEventListener("change", updateLayout);
    return () => query.removeEventListener("change", updateLayout);
  }, []);

  useEffect(() => {
    if (!demo) return;
    const demoData = createDemoData();
    setUserId("demo-user");
    setUserEmail("demo@example.com");
    const storedPortfolioName = window.localStorage.getItem("portfolioName");
    if (storedPortfolioName) {
      setPortfolioName(storedPortfolioName);
    }
    const storedDisplayCurrency = window.localStorage.getItem("displayCurrency:demo") ?? window.localStorage.getItem("displayCurrency");
    if (storedDisplayCurrency && (supportedCurrencies as readonly string[]).includes(storedDisplayCurrency)) {
      setDisplayCurrency(storedDisplayCurrency as Currency);
    }
    setHoldings(demoData.holdings);
    setCashflowTransactions(demoData.transactions);
    setInvestmentTransactions(demoData.investmentTransactions);
    setRecurringExpenses(demoData.recurringExpenses);
    setDebts(demoData.debts);
    setMonthlyBudgets(demoData.budgets);
    setMarket(demoData.market);
    setLoading(false);
  }, [demo]);

  const loadHoldings = useCallback(async () => {
    if (!supabase) {
      setError("Missing Supabase environment variables.");
      setLoading(false);
      return;
    }

    // getSession reads the local session (refreshing it if expired) instead of a round
    // trip to the auth server: middleware already verified it, and RLS guards every query.
    const {
      data: { session },
      error: userError,
    } = await supabase.auth.getSession();
    const user = session?.user;

    if (userError || !user) {
      window.location.href = "/login";
      return;
    }

    setUserId(user.id);
    setUserEmail(user.email ?? "");
    // Open on the last prices this device saw; the live refresh replaces them in place.
    // Without this the whole app waited behind the quote API on every launch.
    try {
      const cached = JSON.parse(window.localStorage.getItem(marketCacheKey(user.id)) ?? "null") as MarketResponse | null;
      const cachedFx = parseFxCache(cached?.fx);
      if (cached?.quotes && cachedFx) setMarket((current) => current ?? { ...cached, fx: cachedFx });
    } catch { /* A missing or corrupt cache just means waiting for live prices. */ }

    const storedDisplayCurrency = window.localStorage.getItem(`displayCurrency:${user.id}`) ?? window.localStorage.getItem("displayCurrency");
    if (storedDisplayCurrency && (supportedCurrencies as readonly string[]).includes(storedDisplayCurrency)) {
      setDisplayCurrency(storedDisplayCurrency as Currency);
    }

    // The seven reads are independent; awaiting them one by one cost a round trip each.
    const [
      { data: settingsData, error: settingsError },
      { data, error: holdingsError },
      { data: transactionData, error: transactionError },
      { data: investmentTransactionData, error: investmentTransactionError },
      { data: recurringData, error: recurringError },
      { data: debtData, error: debtError },
      { data: budgetData, error: budgetError },
    ] = await Promise.all([
      supabase
        .from("user_settings")
        .select("*")
        .maybeSingle(),
      supabase
        .from("holdings")
        .select("*")
        // Cash accounts were retired; rows saved back then stay stored but unread.
        .neq("asset_type", "cash")
        .order("asset_type", { ascending: true })
        .order("symbol", { ascending: true }),
      supabase
        .from("cashflow_transactions")
        .select("*")
        .order("transaction_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("investment_transactions")
        .select("*")
        .order("transaction_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("recurring_expenses")
        .select("*")
        .order("next_due_date", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase
        .from("debts")
        .select("*")
        .order("next_payment_date", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase
        .from("monthly_budgets")
        .select("*")
        .order("month", { ascending: false })
        .order("category", { ascending: true }),
    ]);

    if (settingsError) {
      if (!settingsError.message.includes("user_settings")) {
        setError(settingsError.message);
      }
    } else {
      setPortfolioName(settingsData?.portfolio_name ?? "");
      const storedCurrency = settingsData?.display_currency;
      if (storedCurrency && (supportedCurrencies as readonly string[]).includes(storedCurrency)) {
        setDisplayCurrency(storedCurrency as Currency);
        window.localStorage.setItem(`displayCurrency:${user.id}`, storedCurrency);
      }
      // The account copy wins over this browser's, so every device opens in the last choice.
      const storedLedgerCurrency = settingsData?.ledger_currency;
      if (storedLedgerCurrency && (supportedCurrencies as readonly string[]).includes(storedLedgerCurrency)) {
        setLedgerCurrencyPref(storedLedgerCurrency as Currency);
        window.localStorage.setItem(`ledgerCurrency:${user.id}`, storedLedgerCurrency);
      }
    }

    if (holdingsError) {
      setError(holdingsError.message);
    } else {
      setHoldings((data ?? []) as Holding[]);
    }

    if (transactionError) {
      setError(transactionError.message.includes("cashflow_transactions")
        ? "Please run supabase/migrations/0005_cashflow_transactions.sql in Supabase SQL Editor."
        : transactionError.message);
    } else {
      setCashflowTransactions((transactionData ?? []) as CashflowTransaction[]);
    }

    if (investmentTransactionError) {
      setError(investmentTransactionError.message.includes("investment_transactions")
        ? "Please run supabase/migrations/0017_investment_transactions.sql in Supabase SQL Editor."
        : investmentTransactionError.message);
    } else {
      setInvestmentTransactions((investmentTransactionData ?? []) as InvestmentTransaction[]);
    }

    if (recurringError) {
      setError(recurringError.message.includes("recurring_expenses")
        ? "Please run supabase/migrations/0006_recurring_expenses.sql in Supabase SQL Editor."
        : recurringError.message);
    } else {
      setRecurringExpenses((recurringData ?? []) as RecurringExpense[]);
    }

    if (debtError) {
      setError(debtError.message.includes("debts")
        ? "Please run supabase/migrations/0008_debts.sql in Supabase SQL Editor."
        : debtError.message);
    } else {
      setDebts((debtData ?? []) as Debt[]);
    }

    if (budgetError) {
      setError(budgetError.message.includes("monthly_budgets")
        ? "Please run supabase/migrations/0009_monthly_budgets.sql in Supabase SQL Editor."
        : budgetError.message);
    } else {
      setMonthlyBudgets((budgetData ?? []) as MonthlyBudget[]);
    }

    setLoading(false);
  }, [supabase]);

  const refreshPrices = useCallback(
    async (nextHoldings = holdings) => {
      const requestId = ++priceRequestId.current;
      setRefreshing(true);
      try {
        let cachedFx = null;
        try { cachedFx = parseFxCache(JSON.parse(localStorage.getItem(FX_CACHE_KEY) ?? "null")); } catch { /* Storage may be unavailable. */ }
        const response = await fetch("/api/market/quotes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ holdings: nextHoldings, cachedFx }),
        });
        if (!response.ok) {
          throw new Error("Price refresh failed");
        }
        const data = (await response.json()) as MarketResponse;
        if (requestId === priceRequestId.current) {
          setFxRefreshFailed(false);
          setError((current) => current === "Price refresh failed" ? "" : current);
          try {
            localStorage.setItem(FX_CACHE_KEY, JSON.stringify(data.fx));
            if (userId) localStorage.setItem(marketCacheKey(userId), JSON.stringify(data));
          } catch { /* In-memory data remains usable. */ }
          setMarket((current) => ({
            ...data,
            quotes: { ...(current?.quotes ?? {}), ...data.quotes },
          }));
        }
      } catch (refreshError) {
        if (requestId === priceRequestId.current) {
          setFxRefreshFailed(true);
          setError(refreshError instanceof Error ? refreshError.message : "Price refresh failed");
        }
      } finally {
        if (requestId === priceRequestId.current) setRefreshing(false);
      }
    },
    [holdings, userId],
  );

  useEffect(() => {
    if (demo) return;
    loadHoldings();
  }, [demo, loadHoldings]);

  useEffect(() => {
    if (!demo && !loading) {
      refreshPrices(holdings);
    }
  }, [demo, holdings, loading, refreshPrices]);

  const enriched = useMemo(
    () => enrichHoldings(holdings, market?.quotes ?? {}, market?.fx ?? 1 / 32),
    [holdings, market],
  );
  const overviewHoldings = useMemo(() => aggregateHoldingsForOverview(enriched), [enriched]);
  const totals = useMemo(() => getPortfolioTotals(enriched), [enriched]);
  const investmentPerformance = useMemo(
    () => getInvestmentPerformance(enriched, investmentTransactions, market?.fx ?? 1 / 32),
    [enriched, investmentTransactions, market],
  );
  const editingHolding = useMemo(
    () => holdings.find((holding) => holding.id === editingId) ?? null,
    [editingId, holdings],
  );
  const editingWalletCost = editingHolding?.source_kind === "wallet";
  function changeLocale(nextLocale: Locale) {
    setLocale(nextLocale);
    window.localStorage.setItem("locale", nextLocale);
  }

  function updateForm<K extends keyof HoldingInput>(key: K, value: HoldingInput[K]) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function updateCashflowForm<K extends keyof CashflowTransactionInput>(key: K, value: CashflowTransactionInput[K]) {
    setCashflowForm((current) => {
      const next = {
        ...current,
        [key]: value,
      };
      if (key === "transaction_type") {
        next.category = cashflowCategories[value as CashflowType][0].id;
      }
      return next;
    });
  }

  function updateRecurringForm<K extends keyof RecurringExpenseInput>(key: K, value: RecurringExpenseInput[K]) {
    setRecurringForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function updateDebtForm<K extends keyof DebtInput>(key: K, value: DebtInput[K]) {
    setDebtForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function startEdit(holding: Holding) {
    setEditingId(holding.id);
    setForm({
      asset_type: holding.asset_type,
      symbol: holding.symbol,
      name: holding.name,
      quantity: String(holding.quantity),
      average_cost: holding.cost_known === false ? "" : String(holding.average_cost),
      break_even_price: holding.break_even_price == null
        ? ""
        : String(holding.break_even_price),
      gain_calculation_mode: resolveGainCalculationMode(holding),
      cost_currency: holding.cost_currency,
      market_data_id: holding.market_data_id ?? null,
      market_code: holding.market_code ?? null,
      exchange_code: holding.exchange_code ?? null,
      quote_currency: holding.quote_currency ?? holding.cost_currency,
      lot_size: holding.lot_size ?? (holding.asset_type === "tw_stock" ? 1000 : 1),
      cost_known: holding.cost_known !== false,
    });
    setActiveTab("holdings");
  }

  function startEditCashflow(transaction: CashflowTransaction) {
    setEditingCashflowId(transaction.id);
    setCashflowForm({
      transaction_type: transaction.transaction_type,
      amount: String(transaction.amount),
      currency: transaction.currency,
      category: transaction.category,
      description: transaction.description,
      transaction_date: transaction.transaction_date,
      payment_method: normalizePaymentMethod(transaction.payment_method),
      notes: transaction.notes ?? "",
    });
    setActiveTab("cashflow");
  }

  function startEditRecurring(expense: RecurringExpense) {
    setEditingRecurringId(expense.id);
    setRecurringForm({
      name: expense.name,
      amount: String(expense.amount),
      currency: expense.currency,
      category: expense.category,
      frequency: expense.frequency,
      next_due_date: expense.next_due_date,
      payment_method: normalizePaymentMethod(expense.payment_method),
      is_active: expense.is_active,
      is_subscription: expense.is_subscription ?? false,
      usage_status: expense.usage_status ?? "active",
      reminder_days: String(expense.reminder_days ?? 3),
      notes: expense.notes ?? "",
    });
    setActiveTab("cashflow");
  }

  function startEditDebt(debt: Debt) {
    setEditingDebtId(debt.id);
    setDebtForm({
      name: debt.name,
      debt_type: debt.debt_type,
      original_principal: String(debt.original_principal),
      remaining_principal: String(debt.remaining_principal),
      currency: debt.currency,
      interest_rate: String(debt.interest_rate),
      minimum_payment: String(debt.minimum_payment),
      next_payment_date: debt.next_payment_date,
      lender: debt.lender ?? "",
      is_active: debt.is_active,
      notes: debt.notes ?? "",
    });
    setActiveTab("cashflow");
  }

  function resetForm() {
    setError("");
    setEditingId(null);
    setForm(emptyForm);
  }

  function resetCashflowForm() {
    setEditingCashflowId(null);
    setCashflowForm({
      ...emptyCashflowForm,
      currency: ledgerCurrency,
      // The UTC date is still yesterday during a morning in Asia.
      transaction_date: localDateKey(new Date()),
    });
  }

  function resetRecurringForm() {
    setEditingRecurringId(null);
    setRecurringForm({
      ...emptyRecurringForm,
      currency: ledgerCurrency,
      next_due_date: new Date().toISOString().slice(0, 10),
    });
  }

  function resetDebtForm() {
    setEditingDebtId(null);
    setDebtForm({
      ...emptyDebtForm,
      currency: ledgerCurrency,
      next_payment_date: new Date().toISOString().slice(0, 10),
    });
  }

  async function saveHolding(event: React.FormEvent<HTMLFormElement>, purchaseDate?: string): Promise<boolean> {
    event.preventDefault();
    // A repeated tap would merge the same quantity into the position twice.
    if (savingHoldingRef.current) return false;
    savingHoldingRef.current = true;
    setSavingHolding(true);
    setError("");
    try {
      return await persistHolding(purchaseDate);
    } finally {
      savingHoldingRef.current = false;
      setSavingHolding(false);
    }
  }

  /** The database stamps a purchase with today; move it to the day it happened. */
  async function datePurchase(holdingId: string, purchaseDate: string) {
    if (!supabase) return false;
    const { data: latest } = await supabase
      .from("investment_transactions")
      .select("id, transaction_date")
      .eq("holding_id", holdingId)
      .eq("transaction_type", "buy")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (latest?.transaction_date === purchaseDate) return true;
    if (!latest) return false;
    const { data: dated } = await supabase
      .from("investment_transactions")
      .update({ transaction_date: purchaseDate })
      .eq("id", latest.id)
      .select("id");
    return Boolean(dated?.length);
  }

  async function finishPurchase(holdingId: string, purchaseDate?: string) {
    const dated = !purchaseDate || await datePurchase(holdingId, purchaseDate);
    hapticSuccess();
    setNotice(savedNotice(locale, "holding"));
    resetForm();
    await loadHoldings();
    // The trade itself is saved, so only a date the user chose is worth a warning.
    if (!dated && purchaseDate !== localToday()) setError(purchaseDateWarning[locale]);
  }

  async function persistHolding(purchaseDate?: string): Promise<boolean> {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Changes are not saved."));
      return false;
    }
    if (!supabase || !userId) {
      setError("Supabase is not ready.");
      return false;
    }

    const quantity = Number(form.quantity || 0);
    const averageCost = Number(form.average_cost || 0);
    const gainCalculationMode = form.gain_calculation_mode;
    const breakEvenInput = form.break_even_price.trim();
    const parsedBreakEvenPrice = gainCalculationMode !== "break_even" || breakEvenInput === ""
      ? null
      : Number(breakEvenInput);
    const breakEvenPrice = parsedBreakEvenPrice;
    if (!Number.isFinite(quantity) || !Number.isFinite(averageCost)) {
      setError("Quantity and average cost must be valid numbers.");
      return false;
    }
    // A new zero-quantity position is an empty row that later gets mistaken for
    // the real one and edited into a duplicate.
    if (!editingId && quantity <= 0) {
      setError(tx(locale, "Quantity must be greater than zero."));
      return false;
    }
    if (
      editingId &&
      !editingWalletCost &&
      editingHolding &&
      quantity < editingHolding.quantity
    ) {
      setError(getQuantityDecreaseHelp(locale));
      return false;
    }
    if (
      gainCalculationMode === "break_even" &&
      (breakEvenPrice === null || !Number.isFinite(breakEvenPrice) || breakEvenPrice <= 0)
    ) {
      setError(t.breakEvenInvalid);
      return false;
    }

    if (editingId && editingWalletCost) {
      const { error: costError } = await supabase
        .from("holdings")
        .update({
          average_cost: averageCost,
          break_even_price: breakEvenPrice,
          gain_calculation_mode: gainCalculationMode,
          cost_currency: form.cost_currency,
          cost_known: form.cost_known !== false,
        })
        .eq("id", editingId);

      if (costError) {
        setError(costError.message);
        return false;
      }

      resetForm();
      await loadHoldings();
      return true;
    }

    const payload = {
      ...form,
      asset_type: resolveAssetType(form),
      user_id: userId,
      symbol: form.symbol.toUpperCase().trim(),
      name: form.name.trim() || form.symbol.toUpperCase().trim(),
      quantity,
      average_cost: averageCost,
      break_even_price: breakEvenPrice,
      gain_calculation_mode: gainCalculationMode,
      cost_known: form.cost_known,
    };

    // A manual top-up belongs to the existing position, not a second row. Wallet
    // assets remain separate because their on-chain cost basis is not reliable.
    if (!editingId) {
      const { data: matches, error: findError } = await supabase
        .from("holdings")
        .select("id, quantity, average_cost, break_even_price, gain_calculation_mode, cost_known, name, market_data_id, market_code, exchange_code, quote_currency, lot_size")
        .eq("user_id", userId)
        .eq("source_kind", "manual")
        // Stock types differ only by how the listing was resolved, so a typed
        // SPCX ("stock") and a searched SPCX ("us_stock") are one position.
        .in("asset_type", ["stock", "us_stock", "tw_stock"].includes(payload.asset_type) ? ["stock", "us_stock", "tw_stock"] : [payload.asset_type])
        .eq("symbol", payload.symbol)
        .eq("cost_currency", payload.cost_currency)
        .limit(1);

      if (findError) {
        setError(findError.message);
        return false;
      }

      const existing = matches?.[0];
      if (existing) {
        const mergedQuantity = existing.quantity + quantity;
        const bothCostsKnown = existing.cost_known !== false && payload.cost_known !== false;
        const mergedAverageCost = bothCostsKnown && mergedQuantity > 0
          ? ((existing.quantity * existing.average_cost) + (quantity * averageCost)) / mergedQuantity
          : existing.average_cost;
        const { error: mergeError } = await supabase
          .from("holdings")
          .update({
            quantity: mergedQuantity,
            average_cost: mergedAverageCost,
            break_even_price: breakEvenPrice,
            gain_calculation_mode: gainCalculationMode,
            cost_known: bothCostsKnown,
            name: existing.name || payload.name,
            market_data_id: payload.market_data_id ?? existing.market_data_id ?? null,
            market_code: payload.market_code ?? existing.market_code ?? null,
            exchange_code: payload.exchange_code ?? existing.exchange_code ?? null,
            quote_currency: payload.quote_currency ?? existing.quote_currency ?? null,
            lot_size: payload.lot_size ?? existing.lot_size ?? 1,
          })
          .eq("id", existing.id);

        if (mergeError) {
          setError(mergeError.message);
          return false;
        }

        await finishPurchase(existing.id, purchaseDate);
        return true;
      }
    }

    const query = editingId
      ? supabase.from("holdings").update(payload).eq("id", editingId)
      : supabase.from("holdings").insert(payload);

    const { data: saved, error: saveError } = await query.select("id").single();
    if (saveError) {
      setError(saveError.message);
      return false;
    }

    if (!editingId) {
      await finishPurchase(saved.id, purchaseDate);
      return true;
    }

    hapticSuccess();
    setNotice(savedNotice(locale, "updated"));
    resetForm();
    await loadHoldings();
    return true;
  }

  async function recordInvestmentSale(input: InvestmentSaleInput) {
    if (demo) {
      throw new Error(tx(locale, "Demo mode is read-only. Changes are not saved."));
    }
    if (!supabase || !userId) {
      throw new Error("Supabase is not ready.");
    }

    const { error: saleError } = await supabase.rpc("record_investment_sale", {
      p_fees: input.fees,
      p_holding_id: input.holdingId,
      p_notes: input.notes.trim() || null,
      p_price_per_unit: input.pricePerUnit,
      p_quantity: input.quantity,
      p_transaction_date: input.transactionDate,
    });

    if (saleError) {
      throw new Error(
        saleError.message.includes("record_investment_sale") || saleError.message.includes("investment_transactions")
          ? "Please run supabase/migrations/0017_investment_transactions.sql in Supabase SQL Editor."
          : saleError.message,
      );
    }

    hapticSuccess();
    setError("");
    setNotice(savedNotice(locale, "sale"));
    await loadHoldings();
  }

  async function saveCashflowTransaction(event: React.FormEvent<HTMLFormElement>): Promise<boolean> {
    event.preventDefault();
    return await saveCashflowRecord(cashflowForm) !== false;
  }

  /** Resolves to the saved record's id, or false when nothing was saved. */
  async function saveCashflowRecord(record: CashflowTransactionInput): Promise<string | false> {
    // A slow save invites repeated taps; without this each tap inserted another copy.
    if (savingCashflowRef.current) return false;
    savingCashflowRef.current = true;
    setSavingCashflow(true);
    try {
      return await persistCashflowTransaction(record);
    } finally {
      savingCashflowRef.current = false;
      setSavingCashflow(false);
    }
  }

  async function persistCashflowTransaction(record: CashflowTransactionInput): Promise<string | false> {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Changes are not saved."));
      return false;
    }
    if (!supabase || !userId) {
      setError("Supabase is not ready.");
      return false;
    }

    const amount = Number(record.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(tx(locale, "Amount must be greater than 0."));
      return false;
    }

    const payload = {
      user_id: userId,
      transaction_type: record.transaction_type,
      amount,
      currency: record.currency,
      category: record.category,
      description: record.description.trim() || getCategoryLabel(record.category, locale),
      transaction_date: record.transaction_date,
      payment_method: record.payment_method.trim() || null,
      notes: record.notes.trim() || null,
    };

    const query = editingCashflowId
      ? supabase.from("cashflow_transactions").update(payload).eq("id", editingCashflowId)
      : supabase.from("cashflow_transactions").insert(payload);

    const { data: saved, error: saveError } = await query.select("id").single();
    if (saveError) {
      setError(saveError.message);
      return false;
    }

    if (!editingCashflowId) queueFlowActivity(saved.id);

    setError("");
    setNotice(savedNotice(locale, editingCashflowId ? "updated" : record.transaction_type));
    hapticSuccess();
    resetCashflowForm();
    await loadHoldings();
    return saved.id;
  }

  function saveRecurringExpense(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return saveRecurringRecord(recurringForm, editingRecurringId);
  }

  async function saveRecurringRecord(record: RecurringExpenseInput, id: string | null): Promise<boolean> {
    if (savingBillRef.current) return false;
    savingBillRef.current = true;
    try {
      return await persistRecurringRecord(record, id);
    } finally {
      savingBillRef.current = false;
    }
  }

  async function persistRecurringRecord(record: RecurringExpenseInput, id: string | null): Promise<boolean> {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Changes are not saved."));
      return false;
    }
    if (!supabase || !userId) {
      setError("Supabase is not ready.");
      return false;
    }

    const amount = Number(record.amount || 0);
    const reminderDays = Number(record.reminder_days || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(tx(locale, "Amount must be greater than 0."));
      return false;
    }
    if (!Number.isInteger(reminderDays) || reminderDays < 0 || reminderDays > 60) {
      setError(tx(locale, "Reminder days must be an integer from 0 to 60."));
      return false;
    }

    const payload = {
      user_id: userId,
      name: record.name.trim(),
      amount,
      currency: record.currency,
      category: record.category,
      frequency: record.frequency,
      next_due_date: record.next_due_date,
      payment_method: record.payment_method.trim() || null,
      is_active: record.is_active,
      is_subscription: record.is_subscription,
      usage_status: record.usage_status,
      reminder_days: reminderDays,
      notes: record.notes.trim() || null,
    };

    if (!payload.name) {
      setError(tx(locale, "Please enter a recurring expense name."));
      return false;
    }

    const query = id
      ? supabase.from("recurring_expenses").update(payload).eq("id", id)
      : supabase.from("recurring_expenses").insert(payload);

    const { error: saveError } = await query;
    if (saveError) {
      setError(saveError.message.includes("is_subscription") || saveError.message.includes("usage_status") || saveError.message.includes("reminder_days")
        ? "Please run supabase/migrations/0007_subscription_management.sql in Supabase SQL Editor."
        : saveError.message);
      return false;
    }

    setError("");
    setNotice(savedNotice(locale, id ? "updated" : "added"));
    hapticSuccess();
    resetRecurringForm();
    await loadHoldings();
    return true;
  }

  function saveDebt(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return saveDebtRecord(debtForm, editingDebtId);
  }

  async function saveDebtRecord(record: DebtInput, id: string | null): Promise<boolean> {
    if (savingBillRef.current) return false;
    savingBillRef.current = true;
    try {
      return await persistDebtRecord(record, id);
    } finally {
      savingBillRef.current = false;
    }
  }

  async function persistDebtRecord(record: DebtInput, id: string | null): Promise<boolean> {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Changes are not saved."));
      return false;
    }
    if (!supabase || !userId) {
      setError("Supabase is not ready.");
      return false;
    }

    const originalPrincipal = Number(record.original_principal || 0);
    const remainingPrincipal = Number(record.remaining_principal || 0);
    const interestRate = Number(record.interest_rate || 0);
    const minimumPayment = Number(record.minimum_payment || 0);

    if (!Number.isFinite(originalPrincipal) || !Number.isFinite(remainingPrincipal) || !Number.isFinite(interestRate) || !Number.isFinite(minimumPayment)) {
      setError(tx(locale, "Principal, interest rate, and payment must be valid numbers."));
      return false;
    }
    if (remainingPrincipal < 0 || originalPrincipal < 0 || interestRate < 0 || minimumPayment < 0) {
      setError(tx(locale, "Debt amounts, interest rate, and payment cannot be negative."));
      return false;
    }

    const payload = {
      user_id: userId,
      name: record.name.trim(),
      debt_type: record.debt_type,
      original_principal: originalPrincipal,
      remaining_principal: remainingPrincipal,
      currency: record.currency,
      interest_rate: interestRate,
      minimum_payment: minimumPayment,
      next_payment_date: record.next_payment_date,
      lender: record.lender.trim() || null,
      is_active: record.is_active,
      notes: record.notes.trim() || null,
    };

    if (!payload.name) {
      setError(tx(locale, "Please enter a debt name."));
      return false;
    }

    const query = id
      ? supabase.from("debts").update(payload).eq("id", id)
      : supabase.from("debts").insert(payload);

    const { error: saveError } = await query;
    if (saveError) {
      setError(saveError.message.includes("debts")
        ? "Please run supabase/migrations/0008_debts.sql in Supabase SQL Editor."
        : saveError.message);
      return false;
    }

    setError("");
    setNotice(savedNotice(locale, id ? "updated" : "added"));
    hapticSuccess();
    resetDebtForm();
    await loadHoldings();
    return true;
  }

  async function saveCard(day: number, card: { id: string } | { name: string }) {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Changes are not saved."));
      return false;
    }
    if (!supabase || !userId) return false;
    const next_payment_date = dateForDay(day, new Date());
    const { error: saveError } = "id" in card
      ? await supabase.from("debts").update({ next_payment_date }).eq("id", card.id)
      : await supabase.from("debts").insert({
        user_id: userId,
        name: card.name,
        debt_type: "credit_card",
        original_principal: 0,
        remaining_principal: 0,
        currency: ledgerCurrency,
        next_payment_date,
      });
    if (saveError) {
      setError(saveError.message);
      return false;
    }
    await loadHoldings();
    return true;
  }

  /** Sets each category's budget for the month, replacing one kept in another currency. */
  async function saveBudgets(month: string, items: BudgetItem[]): Promise<boolean> {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Changes are not saved."));
      return false;
    }
    if (!supabase || !userId) {
      setError("Supabase is not ready.");
      return false;
    }
    const { error: saveError } = await supabase.from("monthly_budgets").upsert(
      items.map((item) => ({ ...item, user_id: userId, month: `${month}-01` })),
      { onConflict: "user_id,month,category,currency" },
    );
    if (saveError) {
      setError(saveError.message);
      return false;
    }
    const replaced = monthlyBudgets.filter((budget) => budget.month.slice(0, 7) === month
      && items.some((item) => item.category === budget.category)
      && !items.some((item) => item.category === budget.category && item.currency === budget.currency));
    if (replaced.length) {
      const { error: cleanError } = await supabase.from("monthly_budgets").delete().in("id", replaced.map((budget) => budget.id));
      if (cleanError) setError(cleanError.message);
    }
    setNotice(savedNotice(locale, "updated"));
    await loadHoldings();
    return true;
  }

  async function deleteHolding(id: string) {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Nothing was deleted."));
      return;
    }
    if (!supabase) {
      return;
    }
    const { error: deleteError } = await supabase.from("holdings").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    await loadHoldings();
  }

  async function clearAllHoldings() {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Nothing was deleted."));
      return;
    }
    if (!supabase || !userId || !holdings.length) {
      return;
    }
    const confirmed = window.confirm(
      tx(locale, "Delete all {count} holdings? This cannot be undone. Wallet-tracked assets will reappear after the next wallet sync.", {
        count: holdings.length,
      }),
    );
    if (!confirmed) return;
    const { error: deleteError } = await supabase.from("holdings").delete().eq("user_id", userId).neq("asset_type", "cash");
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    tapMedium();
    resetForm();
    await loadHoldings();
  }

  async function deleteCashflowTransaction(id: string, ask = true): Promise<boolean> {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Nothing was deleted."));
      return false;
    }
    if (!supabase) {
      return false;
    }
    const transaction = cashflowTransactions.find((item) => item.id === id);
    if (ask && !window.confirm(deleteConfirmCopy(locale, transaction?.description ?? ""))) return false;
    const { error: deleteError } = await supabase.from("cashflow_transactions").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return false;
    }
    if (editingCashflowId === id) resetCashflowForm();
    setNotice(savedNotice(locale, "deleted"));
    await loadHoldings();
    return true;
  }

  async function deleteRecurringExpense(id: string) {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Nothing was deleted."));
      return;
    }
    if (!supabase) {
      return;
    }
    const { error: deleteError } = await supabase.from("recurring_expenses").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    if (editingRecurringId === id) resetRecurringForm();
    await loadHoldings();
  }

  async function deleteDebt(id: string) {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Nothing was deleted."));
      return;
    }
    if (!supabase) {
      return;
    }
    const { error: deleteError } = await supabase.from("debts").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    if (editingDebtId === id) resetDebtForm();
    await loadHoldings();
  }

  async function removeBudget(month: string, category: string): Promise<boolean> {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Nothing was deleted."));
      return false;
    }
    if (!supabase) return false;
    const ids = monthlyBudgets.filter((budget) => budget.month.slice(0, 7) === month && budget.category === category).map((budget) => budget.id);
    const { error: deleteError } = await supabase.from("monthly_budgets").delete().in("id", ids);
    if (deleteError) {
      setError(deleteError.message);
      return false;
    }
    setNotice(savedNotice(locale, "deleted"));
    await loadHoldings();
    return true;
  }

  async function signOut() {
    if (demo) {
      window.location.href = "/";
      return;
    }
    if (!supabase) {
      return;
    }
    // The cached quotes list what this account holds; don't leave them for the next person.
    try { window.localStorage.removeItem(marketCacheKey(userId)); } catch { /* Nothing cached. */ }
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  async function deleteAccount() {
    if (demo) {
      throw new Error(tx(locale, "Demo mode is read-only. Nothing was deleted."));
    }
    if (!supabase) {
      throw new Error(tx(locale, "Supabase environment variables are missing."));
    }

    const response = await fetch("/api/account/delete", { method: "DELETE" });
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    if (!response.ok) {
      throw new Error(payload?.error ?? tx(locale, "Could not delete this account."));
    }

    await supabase.auth.signOut();
    window.location.href = "/login?account_deleted=1";
  }

  if (loading || (!market && !fxRefreshFailed) || mobileLayout === null) {
    return <AppLoader label={tx(locale, "Loading portfolio")} />;
  }

  if (!market) {
    const c = fxCopy(locale);
    return <BiometricLock demo={demo} enabled={biometricLock} locale={locale}>
      <main className="flex min-h-[100dvh] items-center justify-center p-5">
        <div role="status" className="apple-card max-w-md space-y-4 border border-line p-6 text-ink">
          <p>{c.unavailable}</p>
          <button type="button" disabled={refreshing} onClick={() => refreshPrices()} className="primary-button focus-ring min-h-11 rounded-xl px-5 disabled:opacity-50">{c.retry}</button>
        </div>
      </main>
    </BiometricLock>;
  }

  if (mobileLayout) {
    return (
      <BiometricLock demo={demo} enabled={biometricLock} locale={locale}>
      <MobilePortfolioApp
        cardReminders={cardReminders}
        nativePlatform={nativePlatform}
        onCardRemindersChange={changeCardReminders}
        onSaveCard={saveCard}
        fxStatus={<FxStatus fx={market.fx} locale={locale} failed={fxRefreshFailed} />}
        biometricAvailable={biometricAvailable}
        biometricLock={biometricLock}
        onBiometricLockChange={changeBiometricLock}
        budgets={monthlyBudgets}
        cashflowForm={cashflowForm}
        debtForm={debtForm}
        debts={debts}
        demo={demo}
        editingDebt={Boolean(editingDebtId)}
        editingCashflowId={editingCashflowId}
        onEditCashflow={startEditCashflow}
        onDeleteCashflow={deleteCashflowTransaction}
        editingHolding={Boolean(editingId)}
        editingWalletHolding={editingWalletCost ? enriched.find((holding) => holding.id === editingId) ?? null : null}
        editingRecurring={Boolean(editingRecurringId)}
        enriched={enriched}
        error={error}
        form={form}
        investmentPerformance={investmentPerformance}
        investmentTransactions={investmentTransactions}
        locale={locale}
        portfolioName={portfolioName}
        recurringExpenses={recurringExpenses}
        recurringForm={recurringForm}
        refreshedAt={market?.refreshedAt}
        refreshing={refreshing}
        transactions={cashflowTransactions}
        displayCurrency={displayCurrency}
        ledgerCurrency={ledgerCurrency}
        onLedgerCurrencyChange={changeLedgerCurrency}
        fx={market?.fx ?? 1 / 32}
        userEmail={userEmail}
        userId={userId}
        onDeleteHolding={deleteHolding}
        onEditHolding={startEdit}
        onSellHolding={setSellingHolding}
        onCloseSale={() => setSellingHolding(null)}
        onRecordSale={recordInvestmentSale}
        sellingHolding={sellingHolding}
        onDeleteDebt={deleteDebt}
        onDeleteRecurring={deleteRecurringExpense}
        onEditDebt={startEditDebt}
        onEditRecurring={startEditRecurring}
        onDisplayCurrencyChange={changeDisplayCurrency}
        onHoldingsChanged={loadHoldings}
        onLocaleChange={changeLocale}
        onPortfolioNameChange={changePortfolioName}
        onRefresh={() => refreshPrices()}
        onResetCashflow={resetCashflowForm}
        onResetDebt={resetDebtForm}
        onResetHolding={resetForm}
        onResetRecurring={resetRecurringForm}
        onSaveCashflow={saveCashflowRecord}
        onSaveDebt={saveDebt}
        onSaveHolding={saveHolding}
        savingHolding={savingHolding}
        onSaveRecurring={saveRecurringExpense}
        onDeleteAccount={deleteAccount}
        onSignOut={signOut}
        onUpdateCashflow={updateCashflowForm}
        onUpdateDebt={updateDebtForm}
        onUpdateHolding={updateForm}
        onUpdateRecurring={updateRecurringForm}
      />
      <SaveToast message={notice} />
      </BiometricLock>
    );
  }

  return (
    <MoneyProvider money={money}>
    <BiometricLock demo={demo} enabled={biometricLock} locale={locale}>
    <main className="min-h-screen px-3 py-3 sm:px-6 sm:py-6">
      <div className="mx-auto grid max-w-[1520px] grid-cols-1 gap-5 lg:grid-cols-[236px_1fr]">
        <aside className="glass-panel app-sidebar p-3.5 lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)] lg:overflow-hidden">
          <div className="flex h-full min-h-0 flex-col">
            <div className="mb-6 flex shrink-0 items-center gap-3 px-2 pt-1">
              <div className="primary-button flex h-11 w-11 items-center justify-center rounded-[16px]">
                <CircleDollarSign size={21} />
              </div>
              <div>
                <h1 className="font-semibold text-ink">{t.appName}</h1>
                <p className="text-xs text-titanium">Portfolio workspace</p>
              </div>
            </div>

            <nav className="app-sidebar-nav min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
              <NavSection label={tx(locale, "Investing")}>
                <NavButton active={activeTab === "dashboard"} icon={<LayoutDashboard size={18} />} label={t.dashboard} onClick={() => setActiveTab("dashboard")} />
                <NavButton active={activeTab === "holdings"} icon={<WalletCards size={18} />} label={t.holdings} onClick={() => setActiveTab("holdings")} />
                <NavButton active={activeTab === "quantities"} icon={<ListChecks size={18} />} label={t.quantities} onClick={() => setActiveTab("quantities")} />
                <NavButton active={activeTab === "analysis"} icon={<BarChart3 size={18} />} label={t.analysis} onClick={() => setActiveTab("analysis")} />
                <NavButton active={activeTab === "earnings"} icon={<CalendarDays size={18} />} label={t.earnings} onClick={() => setActiveTab("earnings")} />
              </NavSection>
              <NavSection label={tx(locale, "Cashflow")}>
                <NavButton active={activeTab === "cashflow"} icon={<ReceiptText size={18} />} label={t.cashflow} onClick={() => setActiveTab("cashflow")} />
                <NavButton active={activeTab === "financialHealth"} icon={<Activity size={18} />} label={t.financialHealth} onClick={() => setActiveTab("financialHealth")} />
                <NavButton active={activeTab === "charts"} icon={<LineChartIcon size={18} />} label={t.charts} onClick={() => setActiveTab("charts")} />
              </NavSection>
              <NavSection label={tx(locale, "System")}>
                <NavButton active={activeTab === "settings"} icon={<Settings size={18} />} label={t.settings} onClick={() => setActiveTab("settings")} />
              </NavSection>
            </nav>

            <div className="mt-5 shrink-0 space-y-2.5 lg:mt-3 lg:border-t lg:border-line lg:px-0.5 lg:pb-1 lg:pt-3">
              <div className="subtle-panel apple-card-sm p-3.5">
                <p className="text-xs uppercase text-titanium">{demo ? "Demo mode" : t.signedIn}</p>
                <p className="mt-1 truncate text-sm text-ink">{demo ? (tx(locale, "Sample data, read-only")) : userEmail}</p>
              </div>
              {!demo && (
                <button
                  className="interactive-muted focus-ring flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm text-ink transition"
                  onClick={signOut}
                  type="button"
                >
                  <LogOut size={16} />
                  {t.signOut}
                </button>
              )}
            </div>
          </div>
        </aside>

        <section className="min-w-0 space-y-5">
          <Header
            activeTab={activeTab}
            displayCurrency={displayCurrency}
            locale={locale}
            refreshedAt={market?.refreshedAt}
            refreshing={refreshing}
            t={t}
            onRefresh={() => refreshPrices()}
            onDisplayCurrencyChange={changeDisplayCurrency}
            onLocaleChange={changeLocale}
          />

          <FxStatus fx={market.fx} locale={locale} failed={fxRefreshFailed} />

          {error && (
            <div className="apple-card-sm border border-rose/30 bg-rose/10 p-4 text-sm text-rose">
              {error}
            </div>
          )}

          {activeTab === "dashboard" && (
            <DesktopHome
              budgets={monthlyBudgets}
              debts={debts}
              holdings={overviewHoldings}
              ledgerMoney={ledgerMoney}
              locale={locale}
              recurringExpenses={recurringExpenses}
              totals={totals}
              transactions={cashflowTransactions}
              onAddHolding={() => setActiveTab("holdings")}
              onOpenLedger={() => setActiveTab("cashflow")}
            />
          )}

          {activeTab === "holdings" && (
            <HoldingsRecord
              demo={demo}
              editingHolding={enriched.find((holding) => holding.id === editingId) ?? null}
              form={form}
              holdings={enriched}
              locale={locale}
              saving={savingHolding}
              transactions={investmentTransactions}
              userId={userId}
              onClearAll={clearAllHoldings}
              onDelete={deleteHolding}
              onEdit={startEdit}
              onHoldingsChanged={loadHoldings}
              onReset={resetForm}
              onSave={saveHolding}
              onSell={recordInvestmentSale}
              onUpdate={updateForm}
            />
          )}

          {activeTab === "quantities" && (
            <StampAlbum holdings={overviewHoldings} locale={locale} transactions={investmentTransactions} onRecord={() => setActiveTab("holdings")} />
          )}

          {activeTab === "cashflow" && (
            <MoneyProvider money={ledgerMoney}>
            <CashflowView
              demo={demo}
              saving={savingCashflow}
              ledgerCurrency={ledgerCurrency}
              onLedgerCurrencyChange={changeLedgerCurrency}
              budgets={monthlyBudgets}
              debts={debts}
              editingId={editingCashflowId}
              form={cashflowForm}
              locale={locale}
              recurringExpenses={recurringExpenses}
              transactions={cashflowTransactions}
              onDelete={deleteCashflowTransaction}
              onRemoveBudget={removeBudget}
              onDeleteDebt={deleteDebt}
              onEdit={startEditCashflow}
              onDeleteRecurring={deleteRecurringExpense}
              onReset={resetCashflowForm}
              onSave={saveCashflowTransaction}
              onSaveBudgets={saveBudgets}
              onSaveDebt={saveDebtRecord}
              onSaveRecurring={saveRecurringRecord}
              onUpdateForm={updateCashflowForm}
            />
            </MoneyProvider>
          )}

          {activeTab === "financialHealth" && (
            <FinanceView debts={debts} holdings={enriched} locale={locale} recurringExpenses={recurringExpenses} transactions={cashflowTransactions} />
          )}

          {activeTab === "charts" && (
            <ChartsView
              debts={debts}
              invested={totals.totalValue}
              locale={locale}
              recurringExpenses={recurringExpenses}
              transactions={cashflowTransactions}
            />
          )}

          {activeTab === "analysis" && (
            <HealthReport demo={demo} holdings={overviewHoldings} locale={locale} performance={investmentPerformance} />
          )}

          {activeTab === "earnings" && <EarningsCalendar demo={demo} holdings={enriched} locale={locale} />}

          {activeTab === "settings" && (
            <SettingsPage
              cardReminders={cardReminders}
              nativePlatform={nativePlatform}
              onCardRemindersChange={changeCardReminders}
              onSaveCard={saveCard}
              debts={debts}
              onDeleteDebt={deleteDebt}
              biometricAvailable={biometricAvailable}
              biometricLock={biometricLock}
              demo={demo}
              displayCurrency={displayCurrency}
              ledgerCurrency={ledgerCurrency}
              locale={locale}
              portfolioName={portfolioName}
              userEmail={userEmail}
              userId={userId}
              onBiometricLockChange={changeBiometricLock}
              onDeleteAccount={deleteAccount}
              onDisplayCurrencyChange={changeDisplayCurrency}
              onLocaleChange={changeLocale}
              onPortfolioNameChange={changePortfolioName}
              onSignOut={signOut}
            />
          )}
        </section>
      </div>
      <SaveToast message={notice} />
    </main>
    </BiometricLock>
    </MoneyProvider>
  );
}

function Header({
  activeTab,
  displayCurrency,
  locale,
  refreshedAt,
  refreshing,
  t,
  onRefresh,
  onDisplayCurrencyChange,
  onLocaleChange,
}: {
  activeTab: Tab;
  displayCurrency: Currency;
  locale: Locale;
  refreshedAt?: string;
  refreshing: boolean;
  t: ReturnType<typeof getDictionary>;
  onRefresh: () => void;
  onDisplayCurrencyChange: (currency: Currency) => void;
  onLocaleChange: (locale: Locale) => void;
}) {
  const title = t[activeTab];
  return (
    <header className="glass-panel apple-card flex items-center justify-between gap-3 px-3.5 py-3 sm:flex-wrap sm:gap-4 sm:px-6 sm:py-4">
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-xl font-semibold capitalize tracking-[-0.035em] text-ink sm:text-2xl">{title}</h2>
        {activeTab !== "dashboard" && (
          <p className="mt-1 truncate text-[11px] text-titanium sm:text-xs">
            {t.lastUpdated}: {refreshedAt ? new Date(refreshedAt).toLocaleString() : "Pending first refresh"}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:flex-wrap sm:gap-3">
        <ThemeToggle compact locale={locale} />
        <label className="pill-panel focus-within:ring-2 focus-within:ring-[var(--accent)]/35 relative hidden h-11 min-w-[118px] cursor-pointer items-center justify-center gap-2 rounded-full px-4 min-[390px]:flex">
          <Languages aria-hidden="true" className="shrink-0 text-[var(--accent)]" size={18} />
          <span className="text-sm font-semibold text-ink">{localeNames[locale]}</span>
          <select
            aria-label={t.language}
            title={localeNames[locale]}
            className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
            value={locale}
            onChange={(event) => onLocaleChange(event.target.value as Locale)}
          >
            {localeOrder.map((item) => <option key={item} value={item}>{localeNames[item]}</option>)}
          </select>
        </label>
        <label className="pill-panel focus-within:ring-2 focus-within:ring-[var(--accent)]/35 relative hidden h-11 min-w-[112px] cursor-pointer items-center justify-center gap-2 rounded-full px-4 min-[520px]:flex">
          <CircleDollarSign aria-hidden="true" className="shrink-0 text-[var(--accent)]" size={18} />
          <span className="text-sm font-semibold text-ink">{currencySymbols[displayCurrency]} {displayCurrency}</span>
          <select
            aria-label={t.baseCurrency}
            title={t.baseCurrency}
            className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
            value={displayCurrency}
            onChange={(event) => onDisplayCurrencyChange(event.target.value as Currency)}
          >
            {supportedCurrencies.map((currency) => (
              <option key={currency} value={currency}>{currencySymbols[currency]} {currency}</option>
            ))}
          </select>
        </label>
        <button
          aria-label={t.refresh}
          className="primary-button focus-ring flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium transition sm:px-4"
          onClick={onRefresh}
          type="button"
        >
          <RefreshCw className={clsx(refreshing && "animate-spin")} size={17} />
          <span className="hidden sm:inline">{t.refresh}</span>
        </button>
      </div>
    </header>
  );
}

function CashflowView({
  demo,
  saving,
  ledgerCurrency,
  onLedgerCurrencyChange,
  budgets,
  debts,
  editingId,
  form,
  locale,
  recurringExpenses,
  transactions,
  onDelete,
  onRemoveBudget,
  onDeleteDebt,
  onEdit,
  onDeleteRecurring,
  onReset,
  onSave,
  onSaveBudgets,
  onSaveDebt,
  onSaveRecurring,
  onUpdateForm,
}: {
  budgets: MonthlyBudget[];
  debts: Debt[];
  editingId: string | null;
  form: CashflowTransactionInput;
  locale: Locale;
  recurringExpenses: RecurringExpense[];
  transactions: CashflowTransaction[];
  onDelete: (id: string) => void;
  onRemoveBudget: (month: string, category: string) => Promise<boolean>;
  onDeleteDebt: (id: string) => Promise<void>;
  onEdit: (transaction: CashflowTransaction) => void;
  onDeleteRecurring: (id: string) => Promise<void>;
  onReset: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => Promise<boolean>;
  onSaveBudgets: (month: string, items: BudgetItem[]) => Promise<boolean>;
  onSaveDebt: (record: DebtInput, id: string | null) => Promise<boolean>;
  onSaveRecurring: (record: RecurringExpenseInput, id: string | null) => Promise<boolean>;
  onUpdateForm: <K extends keyof CashflowTransactionInput>(key: K, value: CashflowTransactionInput[K]) => void;
  demo: boolean;
  ledgerCurrency: Currency;
  onLedgerCurrencyChange: (currency: Currency) => void;
  saving: boolean;
}) {
  const [cashflowMode, setCashflowMode] = useState<"transactions" | "flow" | "budgets">("transactions");
  const [deskStyle, setDeskStyle] = useState<DeskStyle>(() => deskStyles.find((item) => item === window.localStorage.getItem("deskStyle")) ?? "typewriter");

  return (
    <div className="space-y-5">
      <div className="desk-bar">
        <div className="desk-tabs">
          {[
            { id: "transactions" as const, label: deskCopy[locale].entryTab },
            { id: "flow" as const, label: financialCopy(locale).tab },
            { id: "budgets" as const, label: deskCopy[locale].budgetTab },
          ].map((item) => (
            <button aria-pressed={cashflowMode === item.id} className="focus-ring" key={item.id} onClick={() => setCashflowMode(item.id)} type="button">{item.label}</button>
          ))}
        </div>
        {cashflowMode === "transactions" && (
          <DeskStyleSwitch locale={locale} style={deskStyle} onChange={(next) => {
            setDeskStyle(next);
            window.localStorage.setItem("deskStyle", next);
          }} />
        )}
      </div>

      {cashflowMode === "flow" && (
        <CashRiver
          debts={debts}
          locale={locale}
          recurringExpenses={recurringExpenses}
          transactions={transactions}
          onEdit={(transaction) => {
            onEdit(transaction);
            setCashflowMode("transactions");
          }}
        />
      )}

      {cashflowMode === "transactions" && (
        <LedgerDesk
          budgets={budgets}
          debts={debts}
          demo={demo}
          editingId={editingId}
          form={form}
          ledgerCurrency={ledgerCurrency}
          locale={locale}
          recurringExpenses={recurringExpenses}
          saving={saving}
          style={deskStyle}
          transactions={transactions}
          onDelete={onDelete}
          onDeleteDebt={onDeleteDebt}
          onDeleteRecurring={onDeleteRecurring}
          onEdit={onEdit}
          onLedgerCurrencyChange={onLedgerCurrencyChange}
          onReset={onReset}
          onSave={onSave}
          onSaveDebt={onSaveDebt}
          onSaveRecurring={onSaveRecurring}
          onUpdateForm={onUpdateForm}
        />
      )}

      {cashflowMode === "budgets" && (
        <Envelopes budgets={budgets} demo={demo} ledgerCurrency={ledgerCurrency} locale={locale} transactions={transactions} onRemove={onRemoveBudget} onSave={onSaveBudgets} />
      )}
    </div>
  );
}

function NavButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-current={active ? "page" : undefined}
      className={clsx(
        "focus-ring group flex w-full items-center gap-2 rounded-2xl border border-transparent px-2.5 py-2.5 text-left text-sm transition-all duration-200 ease-out hover:translate-x-0.5 hover:border-line hover:bg-[var(--surface-muted)] hover:text-ink active:translate-x-0 motion-reduce:transform-none motion-reduce:transition-none",
        active ? "nav-active shadow-sm" : "text-titanium",
      )}
      onClick={onClick}
      type="button"
    >
      <span
        className={clsx(
          "nav-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition duration-200 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none",
          active ? "nav-icon-active text-[var(--accent)] group-hover:text-[var(--accent)]" : "bg-transparent group-hover:text-ink",
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
      <ChevronRight
        aria-hidden="true"
        className={clsx(
          "-translate-x-1 text-titanium opacity-0 transition duration-200 group-hover:translate-x-0 group-hover:opacity-65 motion-reduce:transform-none motion-reduce:transition-none",
          active && "translate-x-0 opacity-50",
        )}
        size={14}
      />
    </button>
  );
}

function NavSection({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="block">
      <div className="mb-1.5 mt-0.5 flex items-center gap-3 px-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-titanium/80">{label}</span>
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="block space-y-1.5">
        {children}
      </div>
    </div>
  );
}

function getCategoryLabel(categoryId: string, locale: Locale) {
  if (categoryId === totalBudgetCategory) return tx(locale, "Total budget");
  const allCategories = [...cashflowCategories.income, ...cashflowCategories.expense];
  const category = allCategories.find((item) => item.id === categoryId);
  if (!category) return categoryId;
  return tx(locale, category.en);
}


const purchaseDateWarning: Record<Locale, string> = {
  en: "The purchase was saved, but dated today. Please run supabase/migrations/0023_purchase_date.sql in Supabase SQL Editor.",
  es: "La compra se guardó con fecha de hoy. Ejecuta supabase/migrations/0023_purchase_date.sql en Supabase SQL Editor.",
  ja: "購入は保存されましたが、日付は今日になっています。Supabase SQL Editor で supabase/migrations/0023_purchase_date.sql を実行してください。",
  ko: "매수는 저장됐지만 날짜는 오늘로 기록됐습니다. Supabase SQL Editor에서 supabase/migrations/0023_purchase_date.sql을 실행하세요.",
  zh: "這筆買進已經存好，但日期記成今天。請在 Supabase SQL Editor 執行 supabase/migrations/0023_purchase_date.sql。",
};

const savedNoticeCopy: Record<Locale, Record<"holding" | "sale" | "income" | "expense" | "added" | "updated" | "deleted", string>> = {
  en: { holding: "Holding saved", sale: "Sale recorded", income: "Income added", expense: "Expense added", added: "Added", updated: "Record updated", deleted: "Record deleted" },
  es: { holding: "Posición guardada", sale: "Venta registrada", income: "Ingreso añadido", expense: "Gasto añadido", added: "Añadido", updated: "Registro actualizado", deleted: "Registro eliminado" },
  ja: { holding: "保有銘柄を保存しました", sale: "売却を記録しました", income: "収入を追加しました", expense: "支出を追加しました", added: "追加しました", updated: "記録を更新しました", deleted: "記録を削除しました" },
  ko: { holding: "보유 종목을 저장했어요", sale: "매도를 기록했어요", income: "수입이 추가되었습니다", expense: "지출이 추가되었습니다", added: "추가되었습니다", updated: "기록이 수정되었습니다", deleted: "기록이 삭제되었습니다" },
  zh: { holding: "持倉已儲存", sale: "賣出已記錄", income: "收入已新增", expense: "支出已新增", added: "已加進去", updated: "紀錄已更新", deleted: "紀錄已刪除" },
};

function savedNotice(locale: Locale, kind: keyof (typeof savedNoticeCopy)["en"]) {
  return savedNoticeCopy[locale][kind];
}

function deleteConfirmCopy(locale: Locale, description: string) {
  const name = description ? `「${description}」` : "";
  return {
    en: `Delete this record${description ? ` (${description})` : ""}? This cannot be undone.`,
    es: `¿Eliminar este registro${description ? ` (${description})` : ""}? No se puede deshacer.`,
    ja: `この記録${name}を削除しますか？元に戻せません。`,
    ko: `이 기록${name}을 삭제할까요? 되돌릴 수 없습니다.`,
    zh: `要刪除這筆紀錄${name}嗎？刪除後無法復原。`,
  }[locale];
}

