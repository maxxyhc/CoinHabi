"use client";

import { queueFlowActivity } from "@/lib/flow-activity";
import { CashflowFlow } from "@/components/cashflow-flow";
import { DeskStyleSwitch, LedgerDesk } from "@/components/ledger-desk";
import { deskCopy, deskStyles, type DeskStyle } from "@/lib/ledger-desk-copy";
import { financialCopy } from "@/components/financial-summary-copy";
import { FxStatus, fxCopy } from "@/components/fx-status";
import { FX_CACHE_KEY, parseFxCache } from "@/lib/market/fx";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  CalendarDays,
  Car,
  ChevronRight,
  CircleDollarSign,
  Ellipsis,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  LineChart as LineChartIcon,
  Languages,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Plus,
  ReceiptText,
  RefreshCw,
  Settings,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Utensils,
  WalletCards,
  BriefcaseBusiness,
  X,
} from "lucide-react";
import { SettingsPage } from "@/components/settings-page";
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import clsx from "clsx";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import { HoldingsRecord, localToday } from "@/components/holdings-record";
import { ThemeToggle } from "@/components/theme-toggle";
import { MobilePortfolioApp } from "@/components/mobile-portfolio-app";
import { GainCoverageWarning } from "@/components/gain-coverage-warning";
import { StampAlbum } from "@/components/stamp-album";
import { FinanceView } from "@/components/finance-view";
import { HealthReport } from "@/components/health-report";
import { EarningsCalendar } from "@/components/earnings-calendar";
import { DesktopHome } from "@/components/desktop-home";
import { InfoTip } from "@/components/info-tip";
import {
  getQuantityDecreaseHelp,
} from "@/components/investment-ledger";
import { MoneyProvider, useMoney } from "@/components/money-context";
import { LedgerCurrencySelect, SaveToast } from "@/components/ledger-ui";
import { createLedgerMoney, createMoney, formatCurrencyBuckets, type MoneyFmt } from "@/lib/money";
import { createDemoData } from "@/lib/demo-data";
import { BiometricLock } from "@/components/biometric-lock";
import { authenticate, isBiometricAvailable, isNativePlatform } from "@/lib/biometric";
import { dateForDay } from "@/lib/card-reminders";
import { requestNotificationPermission, syncCardReminders } from "@/lib/notifications";
import { hapticSuccess, tapMedium } from "@/lib/haptics";
import {
  aggregateHoldingsForOverview,
  currencyAmountToUsd,
  currencyBucketTotal,
  currencySymbols,
  emptyCurrencyBuckets,
  enrichHoldings,
  getMonthlyCashflowOverview,
  getInvestmentPerformance,
  getPortfolioTotals,
  isSameMonth,
  parseDateOnly,
  resolveAssetType,
  resolveGainCalculationMode,
  type CurrencyBuckets,
  type CurrencyFxInput,
  type MonthlyCashflowOverview,
} from "@/lib/calculations";
import { localDateKey } from "@/lib/payment-schedule";
import { AppLoader } from "@/components/app-loader";
import { getDictionary, isLocale, localeNames, localeOrder, tx } from "@/lib/i18n";
import { supportedCurrencies, totalBudgetCategory } from "@/lib/types";
import type { CashflowTransaction, CashflowTransactionInput, CashflowType, Currency, Debt, DebtInput, EnrichedHolding, Holding, HoldingInput, InvestmentSaleInput, InvestmentTransaction, Locale, MarketResponse, MonthlyBudget, MonthlyBudgetInput, RecurringExpense, RecurringExpenseInput } from "@/lib/types";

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

const emptyBudgetForm: MonthlyBudgetInput = {
  month: new Date().toISOString().slice(0, 7),
  category: "total",
  amount: "",
  currency: "USD",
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

const cashflowCategoryIcons = {
  bonus: Gift,
  education: GraduationCap,
  entertainment: Gamepad2,
  food: Utensils,
  health: HeartPulse,
  housing: House,
  investment: TrendingUp,
  investment_income: TrendingUp,
  other_expense: Ellipsis,
  other_income: Ellipsis,
  salary: BriefcaseBusiness,
  shopping: ShoppingBag,
  side_income: HandCoins,
  transport: Car,
};

const chartColors = [
  "rgb(var(--blue))",
  "rgb(var(--mint))",
  "rgb(var(--amber))",
  "rgb(var(--rose))",
  "rgb(var(--ink))",
  "rgb(var(--titanium))",
];

function sanitizeNumericInput(value: string, allowDecimal: boolean) {
  const normalized = value.replace(/,/g, "").trim();
  const pattern = allowDecimal ? /^\d*(?:\.\d*)?$/ : /^\d*$/;
  if (!pattern.test(normalized)) return null;
  if (normalized === "") return "";

  const [integerPart, decimalPart] = normalized.split(".");
  const trimmedInteger = integerPart.replace(/^0+(?=\d)/, "") || "0";
  return decimalPart === undefined ? trimmedInteger : `${trimmedInteger}.${decimalPart}`;
}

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
  const [budgetForm, setBudgetForm] = useState<MonthlyBudgetInput>(emptyBudgetForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCashflowId, setEditingCashflowId] = useState<string | null>(null);
  const [editingRecurringId, setEditingRecurringId] = useState<string | null>(null);
  const [editingDebtId, setEditingDebtId] = useState<string | null>(null);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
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
    if (!editingBudgetId) setBudgetForm((current) => ({ ...current, currency: nextCurrency }));
  }, [editingBudgetId, editingCashflowId, editingDebtId, editingRecurringId]);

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

  function updateBudgetForm<K extends keyof MonthlyBudgetInput>(key: K, value: MonthlyBudgetInput[K]) {
    setBudgetForm((current) => ({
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

  function startEditBudget(budget: MonthlyBudget) {
    setEditingBudgetId(budget.id);
    setBudgetForm({
      month: budget.month.slice(0, 7),
      category: budget.category,
      amount: String(budget.amount),
      currency: budget.currency,
      notes: budget.notes ?? "",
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

  function resetBudgetForm() {
    setEditingBudgetId(null);
    setBudgetForm({
      ...emptyBudgetForm,
      category: totalBudgetCategory,
      currency: ledgerCurrency,
      month: new Date().toISOString().slice(0, 7),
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

  async function saveMonthlyBudget(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Changes are not saved."));
      return;
    }
    if (!supabase || !userId) {
      setError("Supabase is not ready.");
      return;
    }

    const amount = Number(budgetForm.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(tx(locale, "Budget amount must be greater than 0."));
      return;
    }

    const payload = {
      user_id: userId,
      month: `${budgetForm.month}-01`,
      category: budgetForm.category,
      amount,
      currency: budgetForm.currency,
      notes: budgetForm.notes.trim() || null,
    };

    const query = editingBudgetId
      ? supabase.from("monthly_budgets").update(payload).eq("id", editingBudgetId)
      : supabase.from("monthly_budgets").upsert(payload, { onConflict: "user_id,month,category,currency" });

    const { error: saveError } = await query;
    if (saveError) {
      setError(saveError.message.includes("monthly_budgets")
        ? "Please run supabase/migrations/0011_multi_currency_total_budget.sql in Supabase SQL Editor."
        : saveError.message);
      return;
    }

    resetBudgetForm();
    await loadHoldings();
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

  async function deleteMonthlyBudget(id: string) {
    if (demo) {
      setError(tx(locale, "Demo mode is read-only. Nothing was deleted."));
      return;
    }
    if (!supabase) {
      return;
    }
    const { error: deleteError } = await supabase.from("monthly_budgets").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    if (editingBudgetId === id) resetBudgetForm();
    await loadHoldings();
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
              budgetEditingId={editingBudgetId}
              budgetForm={budgetForm}
              budgets={monthlyBudgets}
              debts={debts}
              editingId={editingCashflowId}
              form={cashflowForm}
              locale={locale}
              recurringExpenses={recurringExpenses}
              transactions={cashflowTransactions}
              onDelete={deleteCashflowTransaction}
              onDeleteBudget={deleteMonthlyBudget}
              onDeleteDebt={deleteDebt}
              onEdit={startEditCashflow}
              onEditBudget={startEditBudget}
              onDeleteRecurring={deleteRecurringExpense}
              onReset={resetCashflowForm}
              onResetBudget={resetBudgetForm}
              onSave={saveCashflowTransaction}
              onSaveBudget={saveMonthlyBudget}
              onSaveDebt={saveDebtRecord}
              onSaveRecurring={saveRecurringRecord}
              onUpdateBudgetForm={updateBudgetForm}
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
              enriched={enriched}
              locale={locale}
              recurringExpenses={recurringExpenses}
              totals={totals}
              transactions={cashflowTransactions}
              twdToUsd={market?.fx ?? 1 / 32}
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

function ChartsView({
  debts,
  enriched,
  locale,
  recurringExpenses,
  totals,
  transactions,
  twdToUsd,
}: {
  debts: Debt[];
  enriched: EnrichedHolding[];
  locale: Locale;
  recurringExpenses: RecurringExpense[];
  totals: ReturnType<typeof getPortfolioTotals>;
  transactions: CashflowTransaction[];
  twdToUsd: CurrencyFxInput;
}) {
  const zh = locale === "zh";
  const monthlyCashflow = useMemo(() => getMonthlyCashflowChartData(transactions, twdToUsd, locale), [locale, transactions, twdToUsd]);
  const expenseCategoryData = useMemo(() => getExpenseCategoryChartData(transactions, twdToUsd, locale), [locale, transactions, twdToUsd]);
  const fixedExpenseTrend = useMemo(() => getFixedExpenseTrendData(recurringExpenses, twdToUsd, locale), [locale, recurringExpenses, twdToUsd]);
  const subscriptionAnnualized = useMemo(() => getSubscriptionAnnualizedData(recurringExpenses, twdToUsd), [recurringExpenses, twdToUsd]);
  const debtDecline = useMemo(() => getDebtDeclineData(debts, twdToUsd, locale), [debts, locale, twdToUsd]);
  const netWorthTrend = useMemo(() => getNetWorthTrendData(transactions, totals.totalValue - getDebtPrincipalUsd(debts, twdToUsd), twdToUsd, locale), [debts, locale, totals.totalValue, transactions, twdToUsd]);

  return (
    <div className="space-y-5">
      <section className="glass-panel apple-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-titanium">{tx(locale, "Visual overview of cashflow, recurring costs, debt, and portfolio data")}</p>
            <h3 className="mt-2 text-3xl font-semibold tracking-[-0.045em] text-ink">{tx(locale, "Charts")}</h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-titanium">
              {zh
                ? "圖表使用目前已輸入的資料與現有匯率換算成 USD。淨資產趨勢是依記帳現金流回推的估算，不是完整歷史價格快照。"
                : "Charts use your current data and FX rate normalized to USD. Net worth trend is cashflow-based estimated history, not a full historical price snapshot."}
            </p>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-2 text-xs font-medium text-titanium">
            {zh ? `${enriched.length} 筆資產資料` : `${enriched.length} holding rows`}
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartCard title={tx(locale, "Monthly income vs expense")} subtitle={tx(locale, "Grouped by transaction date for the last 6 months.")} isEmpty={!monthlyCashflow.some((item) => item.income || item.expense)}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthlyCashflow}>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.22)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(value) => compactUsd(Number(value))} tickLine={false} axisLine={false} width={54} />
              <Tooltip content={<MoneyTooltip />} />
              <Bar dataKey="income" name={tx(locale, "Income")} fill="rgb(var(--mint))" radius={[8, 8, 0, 0]} />
              <Bar dataKey="expense" name={tx(locale, "Expense")} fill="rgb(var(--rose))" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={tx(locale, "Expense category pie")} subtitle={tx(locale, "Shows this month's expense mix by category.")} isEmpty={!expenseCategoryData.length}>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={expenseCategoryData} dataKey="value" innerRadius={62} outerRadius={106} paddingAngle={4}>
                {expenseCategoryData.map((entry, index) => (
                  <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />
                ))}
              </Pie>
              <Tooltip content={<MoneyTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <ChartLegend data={expenseCategoryData} />
        </ChartCard>

        <ChartCard title={tx(locale, "Fixed expense trend")} subtitle={tx(locale, "Estimated for the next 6 months from active recurring expenses.")} isEmpty={!fixedExpenseTrend.some((item) => item.value)}>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={fixedExpenseTrend}>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.22)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(value) => compactUsd(Number(value))} tickLine={false} axisLine={false} width={54} />
              <Tooltip content={<MoneyTooltip />} />
              <Line type="monotone" dataKey="value" name={tx(locale, "Fixed expenses")} stroke="var(--accent)" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={tx(locale, "Subscription annualized cost")} subtitle={tx(locale, "Monthly and yearly subscriptions converted to annual cost.")} isEmpty={!subscriptionAnnualized.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={subscriptionAnnualized} layout="vertical" margin={{ left: 16, right: 16 }}>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.22)" horizontal={false} />
              <XAxis type="number" tickFormatter={(value) => compactUsd(Number(value))} tickLine={false} axisLine={false} />
              <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} width={110} />
              <Tooltip content={<MoneyTooltip />} />
              <Bar dataKey="value" name={tx(locale, "Annualized cost")} fill="var(--accent)" radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={tx(locale, "Debt decline curve")} subtitle={tx(locale, "12-month estimate from current principal and minimum payments, excluding interest changes.")} isEmpty={!debtDecline.some((item) => item.value)}>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={debtDecline}>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.22)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(value) => compactUsd(Number(value))} tickLine={false} axisLine={false} width={54} />
              <Tooltip content={<MoneyTooltip />} />
              <Line type="monotone" dataKey="value" name={tx(locale, "Remaining debt")} stroke="rgb(var(--rose))" strokeWidth={3} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={tx(locale, "Net worth trend")} subtitle={tx(locale, "Estimated from current net worth and the last 6 months of recorded cashflow.")} isEmpty={!netWorthTrend.some((item) => item.value)}>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={netWorthTrend}>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.22)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(value) => compactUsd(Number(value))} tickLine={false} axisLine={false} width={54} />
              <Tooltip content={<MoneyTooltip />} />
              <Line type="monotone" dataKey="value" name={tx(locale, "Estimated net worth")} stroke="rgb(var(--mint))" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({
  children,
  isEmpty,
  subtitle,
  title,
}: {
  children: React.ReactNode;
  isEmpty: boolean;
  subtitle: string;
  title: string;
}) {
  return (
    <section className="glass-panel apple-card p-5 sm:p-6">
      <div className="mb-4">
        <h3 className="text-xl font-semibold text-ink">{title}</h3>
        <p className="mt-1 text-sm text-titanium">{subtitle}</p>
      </div>
      {isEmpty ? (
        <div className="subtle-panel apple-card-sm flex h-[280px] items-center justify-center p-6 text-center text-sm text-titanium">
          No data yet
        </div>
      ) : children}
    </section>
  );
}

function ExpandedListModal({
  children,
  onClose,
  subtitle,
  title,
}: {
  children: React.ReactNode;
  onClose: () => void;
  subtitle: string;
  title: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm">
      <section className="glass-panel apple-card flex max-h-[86vh] w-full max-w-4xl flex-col p-5 shadow-2xl sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-2xl font-semibold tracking-[-0.035em] text-ink">{title}</h3>
            <p className="mt-1 text-sm text-titanium">{subtitle}</p>
          </div>
          <button
            aria-label="Close"
            className="focus-ring rounded-full border border-line p-2 text-titanium transition hover:bg-white/10 hover:text-ink"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {children}
        </div>
      </section>
    </div>
  );
}

function CashflowView({
  demo,
  saving,
  ledgerCurrency,
  onLedgerCurrencyChange,
  budgetEditingId,
  budgetForm,
  budgets,
  debts,
  editingId,
  form,
  locale,
  recurringExpenses,
  transactions,
  onDelete,
  onDeleteBudget,
  onDeleteDebt,
  onEdit,
  onEditBudget,
  onDeleteRecurring,
  onReset,
  onResetBudget,
  onSave,
  onSaveBudget,
  onSaveDebt,
  onSaveRecurring,
  onUpdateBudgetForm,
  onUpdateForm,
}: {
  budgetEditingId: string | null;
  budgetForm: MonthlyBudgetInput;
  budgets: MonthlyBudget[];
  debts: Debt[];
  editingId: string | null;
  form: CashflowTransactionInput;
  locale: Locale;
  recurringExpenses: RecurringExpense[];
  transactions: CashflowTransaction[];
  onDelete: (id: string) => void;
  onDeleteBudget: (id: string) => void;
  onDeleteDebt: (id: string) => Promise<void>;
  onEdit: (transaction: CashflowTransaction) => void;
  onEditBudget: (budget: MonthlyBudget) => void;
  onDeleteRecurring: (id: string) => Promise<void>;
  onReset: () => void;
  onResetBudget: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => Promise<boolean>;
  onSaveBudget: (event: React.FormEvent<HTMLFormElement>) => void;
  onSaveDebt: (record: DebtInput, id: string | null) => Promise<boolean>;
  onSaveRecurring: (record: RecurringExpenseInput, id: string | null) => Promise<boolean>;
  onUpdateBudgetForm: <K extends keyof MonthlyBudgetInput>(key: K, value: MonthlyBudgetInput[K]) => void;
  onUpdateForm: <K extends keyof CashflowTransactionInput>(key: K, value: CashflowTransactionInput[K]) => void;
  demo: boolean;
  ledgerCurrency: Currency;
  onLedgerCurrencyChange: (currency: Currency) => void;
  saving: boolean;
}) {
  const money = useMoney();
  const zh = locale === "zh";
  const [cashflowMode, setCashflowMode] = useState<"transactions" | "flow" | "budgets">("transactions");
  const [deskStyle, setDeskStyle] = useState<DeskStyle>(() => deskStyles.find((item) => item === window.localStorage.getItem("deskStyle")) ?? "typewriter");
  const [overviewMode, setOverviewMode] = useState<"monthly" | "yearly">("monthly");
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(new Date().toISOString().slice(0, 10));
  const [expandedList, setExpandedList] = useState<"transactions" | null>(null);
  const [transactionHistoryFilter, setTransactionHistoryFilter] = useState<"income" | "expense">("expense");
  const monthTransactions = transactions.filter((transaction) => isSameMonth(transaction.transaction_date));
  const selectedMonthKey = selectedCalendarDate.slice(0, 7);
  const selectedMonthTransactions = transactions.filter((transaction) => transaction.transaction_date.slice(0, 7) === selectedMonthKey);
  const filteredSelectedMonthTransactions = selectedMonthTransactions.filter((transaction) => {
    return transaction.transaction_type === transactionHistoryFilter;
  });
  const selectedMonthLabel = formatMonthYearKey(selectedMonthKey, locale);
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const currentBudgets = budgets.filter((budget) => budget.month.slice(0, 7) === currentMonthKey);
  const budgetRows = getBudgetRows(currentBudgets, monthTransactions, locale);
  const totalBudgetRows = budgetRows.filter((row) => row.budget.category === totalBudgetCategory);
  const categoryBudgetRows = budgetRows.filter((row) => row.budget.category !== totalBudgetCategory);
  const summaryBudgetRows = totalBudgetRows.length ? totalBudgetRows : categoryBudgetRows;
  const overBudgetRows = budgetRows.filter((row) => row.remaining < 0);
  const activeRecurringExpenses = recurringExpenses.filter((expense) => expense.is_active);
  const activeDebts = debts.filter((debt) => debt.is_active);
  const monthlyOverview = getMonthlyCashflowOverview(monthTransactions, activeRecurringExpenses, activeDebts);
  const yearlyOverview = getYearlyCashflowOverview(transactions, activeRecurringExpenses, activeDebts);
  const overview = overviewMode === "monthly" ? monthlyOverview : yearlyOverview;
  const overviewPeriodLabel = overviewMode === "monthly"
    ? new Date().toLocaleDateString(locale === "zh" ? "zh-TW" : "en-US", { month: "long", year: "numeric" })
    : String(new Date().getFullYear());
  const transactionHistoryTitle = transactionHistoryFilter === "income" ? tx(locale, "Monthly income details") : tx(locale, "Monthly expense details");

  function changeSelectedHistoryMonth(offset: number) {
    const selected = parseDateOnly(selectedCalendarDate);
    const next = new Date(selected.getFullYear(), selected.getMonth() + offset, 1);
    setSelectedCalendarDate(toDateKey(next));
  }

  function openTransactionHistory(filter: "income" | "expense") {
    setSelectedCalendarDate(new Date().toISOString().slice(0, 10));
    setTransactionHistoryFilter(filter);
    setExpandedList("transactions");
  }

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
        <>
          <section className="glass-panel apple-card p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-2xl font-semibold tracking-[-0.035em] text-ink">{overviewMode === "monthly" ? (tx(locale, "Monthly cashflow overview")) : (tx(locale, "Yearly cashflow overview"))}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="focus-ring h-9 rounded-full border border-line bg-panel px-3 pr-8 text-sm text-ink"
                  value={overviewMode}
                  onChange={(event) => setOverviewMode(event.target.value as "monthly" | "yearly")}
                >
                  <option value="monthly">{tx(locale, "Monthly cashflow overview")}</option>
                  <option value="yearly">{tx(locale, "Yearly cashflow overview")}</option>
                </select>
                <span className="rounded-full bg-white/10 px-3 py-2 text-xs font-medium text-titanium">
                  {overviewPeriodLabel}
                </span>
                <LedgerCurrencySelect locale={locale} value={ledgerCurrency} onChange={onLedgerCurrencyChange} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-6">
              <MetricCard
                actionLabel={overviewMode === "monthly" ? (tx(locale, "View monthly income details")) : undefined}
                icon={<ReceiptText size={20} />}
                label={overviewMode === "monthly" ? (tx(locale, "Monthly income")) : (tx(locale, "Yearly income"))}
                onClick={overviewMode === "monthly" ? () => openTransactionHistory("income") : undefined}
                trend={1}
                value={formatCurrencyBuckets(money, overview.income)}
              />
              <MetricCard
                actionLabel={overviewMode === "monthly" ? (tx(locale, "View monthly expense details")) : undefined}
                icon={<ReceiptText size={20} />}
                label={overviewMode === "monthly" ? (tx(locale, "Monthly expenses")) : (tx(locale, "Yearly expenses"))}
                onClick={overviewMode === "monthly" ? () => openTransactionHistory("expense") : undefined}
                trend={-1}
                value={formatCurrencyBuckets(money, overview.expenses)}
              />
              <MetricCard
                actionLabel={tx(locale, "View recurring expense details")}
                icon={<RefreshCw size={20} />}
                label={overviewMode === "monthly" ? (tx(locale, "Recurring")) : (tx(locale, "Annualized recurring"))}
                onClick={() => setCashflowMode("transactions")}
                trend={hasCurrencyValue(overview.recurring) ? -1 : undefined}
                value={formatCurrencyBuckets(money, overview.recurring)}
              />
              <MetricCard
                actionLabel={tx(locale, "View loan and debt details")}
                icon={<Activity size={20} />}
                label={overviewMode === "monthly" ? (tx(locale, "Debt minimums")) : (tx(locale, "Annualized debt minimums"))}
                onClick={() => setCashflowMode("transactions")}
                trend={hasCurrencyValue(overview.debtPayments) ? -1 : undefined}
                value={formatCurrencyBuckets(money, overview.debtPayments)}
              />
              <MetricCard label={tx(locale, "Estimated leftover")} value={formatCurrencyBuckets(money, overview.leftover)} trend={currencyBucketTotal(overview.leftover)} icon={<CircleDollarSign size={20} />} />
              <MetricCard label={tx(locale, "Fixed pressure")} value={formatPressureRatio(overview)} trend={-overview.pressureRatio} icon={<BarChart3 size={20} />} />
            </div>
          </section>
          <CashflowFlow transactions={transactions} locale={locale} />
        </>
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
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[420px_1fr]">
        <section className="glass-panel apple-card p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-2xl font-semibold tracking-[-0.035em] text-ink">
                {budgetEditingId
                  ? tx(locale, budgetForm.category === totalBudgetCategory ? "Edit total budget" : "Edit category budget")
                  : tx(locale, budgetForm.category === totalBudgetCategory ? "Add total budget" : "Add category budget")}
              </h3>
              <p className="mt-1 text-sm text-titanium">
                {tx(locale, budgetForm.category === totalBudgetCategory
                  ? "Set one total budget and compare it with this month's expenses."
                  : "Set a limit for one spending category.")}
              </p>
            </div>
            {budgetEditingId && (
              <button className="focus-ring rounded-full border border-line px-3 py-2 text-xs text-titanium hover:text-ink" onClick={onResetBudget} type="button">
                {tx(locale, "Cancel edit")}
              </button>
            )}
          </div>

          <form className="space-y-4" onSubmit={onSaveBudget}>
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-line bg-[var(--surface-muted)] p-1.5" role="group" aria-label={tx(locale, "Budget mode")}>
              <button
                className={clsx(
                  "focus-ring min-h-11 rounded-xl px-3 text-sm font-semibold transition",
                  budgetForm.category === totalBudgetCategory ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm" : "text-titanium hover:bg-panel hover:text-ink",
                )}
                onClick={() => onUpdateBudgetForm("category", totalBudgetCategory)}
                type="button"
              >
                {tx(locale, "Total budget")}
              </button>
              <button
                className={clsx(
                  "focus-ring min-h-11 rounded-xl px-3 text-sm font-semibold transition",
                  budgetForm.category !== totalBudgetCategory ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm" : "text-titanium hover:bg-panel hover:text-ink",
                )}
                onClick={() => onUpdateBudgetForm("category", cashflowCategories.expense[0].id)}
                type="button"
              >
                {tx(locale, "Category budget")}
              </button>
            </div>

            <Field label={tx(locale, "Month")}>
              <input className="input-control focus-ring w-full px-3 text-ink" type="month" value={budgetForm.month} onChange={(event) => onUpdateBudgetForm("month", event.target.value)} required />
            </Field>

            {budgetForm.category !== totalBudgetCategory && (
              <Field label={tx(locale, "Category")}>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
                  {cashflowCategories.expense.map((category) => {
                    const CategoryIcon = cashflowCategoryIcons[category.id as keyof typeof cashflowCategoryIcons] ?? Ellipsis;
                    const active = budgetForm.category === category.id;
                    return (
                      <button
                        aria-pressed={active}
                        className={clsx(
                          "focus-ring flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3 text-center text-xs font-medium transition duration-200 xl:min-h-[82px]",
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-ink shadow-sm"
                            : "border-line bg-[var(--surface-muted)] text-titanium hover:-translate-y-0.5 hover:border-[var(--accent)] hover:bg-panel hover:text-ink",
                        )}
                        key={category.id}
                        onClick={() => onUpdateBudgetForm("category", category.id)}
                        type="button"
                      >
                        <CategoryIcon className={active ? "text-[var(--accent)]" : ""} size={19} />
                        <span>{getCategoryLabel(category.id, locale)}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={`${tx(locale, "Budget amount")} · ${budgetForm.currency}`}>
                <NumericInput value={budgetForm.amount} onChange={(value) => onUpdateBudgetForm("amount", value)} />
              </Field>
            </div>

            <Field label={tx(locale, "Notes")}>
              <textarea
                className="input-control focus-ring min-h-24 w-full resize-none px-3 py-3 text-ink"
                placeholder={tx(locale, "Optional")}
                value={budgetForm.notes}
                onChange={(event) => onUpdateBudgetForm("notes", event.target.value)}
              />
            </Field>

            <button className="primary-button focus-ring flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-4 font-medium" type="submit">
              <Plus size={17} />
              {budgetEditingId
                ? tx(locale, budgetForm.category === totalBudgetCategory ? "Update total budget" : "Update category budget")
                : tx(locale, budgetForm.category === totalBudgetCategory ? "Save total budget" : "Save category budget")}
            </button>
          </form>
        </section>

        <section className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <MetricCard label={tx(locale, "Monthly budget")} value={formatBudgetLimitTotal(summaryBudgetRows, money)} icon={<ReceiptText size={20} />} />
            <MetricCard label={tx(locale, "Spent")} value={formatBudgetSpentTotal(summaryBudgetRows, money)} trend={summaryBudgetRows.length ? -1 : undefined} icon={<Activity size={20} />} />
            <MetricCard label={tx(locale, "Over budget")} value={String(overBudgetRows.length)} trend={overBudgetRows.length ? -1 : undefined} icon={<ListChecks size={20} />} />
          </div>

          <section className="glass-panel apple-card p-5">
            <div className="mb-5">
              <h3 className="text-xl font-semibold text-ink">{tx(locale, "Total budget")}</h3>
              <p className="mt-1 text-sm text-titanium">{tx(locale, "Showing this month's total budget. Click the item to edit.")}</p>
            </div>

            {!totalBudgetRows.length ? (
              <div className="subtle-panel apple-card-sm p-8 text-center text-titanium">
                {tx(locale, "Add a total budget to see spending, remaining amount, and over-budget status.")}
              </div>
            ) : (
              <BudgetRowsList rows={totalBudgetRows} locale={locale} money={money} onDelete={onDeleteBudget} onEdit={onEditBudget} type="total" />
            )}
          </section>

          <section className="glass-panel apple-card p-5">
            <div className="mb-5">
              <h3 className="text-xl font-semibold text-ink">{tx(locale, "Category budgets")}</h3>
              <p className="mt-1 text-sm text-titanium">{tx(locale, "Showing this month's category budgets. Click an item to edit.")}</p>
            </div>

            {!categoryBudgetRows.length ? (
              <div className="subtle-panel apple-card-sm p-8 text-center text-titanium">
                {tx(locale, "Add a category budget to track category spending.")}
              </div>
            ) : (
              <BudgetRowsList rows={categoryBudgetRows} locale={locale} money={money} onDelete={onDeleteBudget} onEdit={onEditBudget} type="category" />
            )}
          </section>
        </section>
      </div>
      )}

      {expandedList === "transactions" && (
        <ExpandedListModal
          title={transactionHistoryTitle}
          subtitle={zh ? `${selectedMonthLabel}，共 ${filteredSelectedMonthTransactions.length} 筆` : `${selectedMonthLabel}, ${filteredSelectedMonthTransactions.length} records`}
          onClose={() => setExpandedList(null)}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <button className="focus-ring rounded-full border border-line px-3 py-2 text-sm text-titanium hover:text-ink" onClick={() => changeSelectedHistoryMonth(-1)} type="button">
              {tx(locale, "Prev month")}
            </button>
            <p className="font-semibold text-ink">{selectedMonthLabel}</p>
            <button className="focus-ring rounded-full border border-line px-3 py-2 text-sm text-titanium hover:text-ink" onClick={() => changeSelectedHistoryMonth(1)} type="button">
              {tx(locale, "Next month")}
            </button>
          </div>
          {!filteredSelectedMonthTransactions.length ? (
            <div className="subtle-panel apple-card-sm p-8 text-center text-titanium">
              {tx(locale, "There are no matching records.")}
            </div>
          ) : (
            <div className="grid gap-3">
              {filteredSelectedMonthTransactions.map((transaction) => (
                <article className="subtle-panel apple-card-sm p-4" key={transaction.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <button className="text-left" onClick={() => {
                      onEdit(transaction);
                      setExpandedList(null);
                      setCashflowMode("transactions");
                    }} type="button">
                      <span className="block font-semibold text-ink">{transaction.description}</span>
                      <span className="mt-1 block text-xs text-titanium">{formatDateOnly(transaction.transaction_date, locale)} · {getCategoryLabel(transaction.category, locale)}</span>
                      {transaction.notes && <span className="mt-1 block text-xs text-titanium">{transaction.notes}</span>}
                    </button>
                    <span className={clsx("font-semibold", transaction.transaction_type === "income" ? "text-mint" : "text-rose")}>
                      {transaction.transaction_type === "income" ? "+" : "-"}{money.fmtAmountFull(transaction.amount, transaction.currency)}
                    </span>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      aria-label={zh ? `刪除 ${transaction.description}` : `Delete ${transaction.description}`}
                      className="focus-ring rounded-xl border border-line p-2 text-titanium transition hover:bg-rose/10 hover:text-rose"
                      onClick={() => onDelete(transaction.id)}
                      type="button"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </ExpandedListModal>
      )}

    </div>
  );
}

function BudgetRowsList({
  rows,
  locale,
  money,
  onDelete,
  onEdit,
  type,
}: {
  rows: BudgetRow[];
  locale: Locale;
  money: MoneyFmt;
  onDelete: (id: string) => void;
  onEdit: (budget: MonthlyBudget) => void;
  type: "total" | "category";
}) {
  const deleteLabel = type === "total" ? tx(locale, "Delete total budget") : tx(locale, "Delete category budget");

  return (
    <div className="grid gap-3">
      {rows.map((row) => (
        <article className="subtle-panel apple-card-sm p-4" key={row.budget.id}>
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <button className="text-left" onClick={() => onEdit(row.budget)} type="button">
              <span className="block font-semibold text-ink">
                {type === "total" ? tx(locale, "Total budget") : getCategoryLabel(row.budget.category, locale)}
              </span>
              <span className="mt-1 block text-xs text-titanium">{formatDateOnly(row.budget.month, locale)} · {row.budget.currency}</span>
            </button>
            <div className="text-right">
              <p className={clsx("font-semibold", row.remaining < 0 ? "text-rose" : "text-ink")}>{money.fmtAmountFull(row.remaining, row.budget.currency)}</p>
              <p className="mt-1 text-xs text-titanium">{tx(locale, "Remaining")}</p>
            </div>
          </div>
          <div className="mb-3 h-2 rounded-full bg-white/10">
            <div
              className={clsx("h-2 rounded-full", row.percentUsed > 100 ? "bg-rose" : "bg-mint")}
              style={{ width: `${Math.min(100, row.percentUsed)}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-titanium">
            <span>{tx(locale, "Spent")} {money.fmtAmountFull(row.spent, row.budget.currency)} / {money.fmtAmountFull(row.budget.amount, row.budget.currency)}</span>
            <div className="flex items-center gap-2">
              {row.remaining < 0 && <span className="rounded-full bg-rose/10 px-2.5 py-1 text-rose">{tx(locale, "Over budget")}</span>}
              <button
                aria-label={deleteLabel}
                className="focus-ring rounded-xl border border-line p-2 text-titanium transition hover:bg-rose/10 hover:text-rose"
                onClick={() => onDelete(row.budget.id)}
                type="button"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        </article>
      ))}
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

function MetricCard({
  footer,
  actionLabel,
  detail,
  icon,
  info,
  label,
  onClick,
  primary = false,
  trend,
  value,
  warning,
}: {
  footer?: React.ReactNode;
  actionLabel?: string;
  detail?: string;
  icon: React.ReactNode;
  info?: string;
  label: string;
  onClick?: () => void;
  primary?: boolean;
  trend?: number;
  value: string;
  warning?: string;
}) {
  const className = clsx(
    "glass-panel apple-card min-w-0 p-5 text-left [container-type:inline-size]",
    primary && "sm:col-span-2 xl:col-span-1",
    onClick && "focus-ring group transition duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)]",
  );
  const content = (
    <>
      <div className="flex items-center justify-between text-titanium">
        <span className="text-sm">{label}</span>
        <span className="flex items-center gap-1.5">
          {icon}
          {info && <InfoTip text={info} />}
          {warning && <GainCoverageWarning label={warning} text={warning} />}
          {onClick && <ChevronRight aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" size={15} />}
        </span>
      </div>
      {/* Shrink long amounts (e.g. -NT$1,273.38) to fit the card width instead of wrapping. */}
      <p
        className={clsx("mt-5 whitespace-nowrap font-semibold leading-tight tracking-[-0.045em]", trend === undefined ? "text-ink" : trend >= 0 ? "text-mint" : "text-rose")}
        style={{ fontSize: `min(${primary ? 2.25 : 1.875}rem, ${Math.round(160 / Math.max(value.length, 1))}cqi)` }}
      >
        {value}
      </p>
      {detail && <p className="mt-2 text-sm text-titanium">{detail}</p>}
      {footer}
    </>
  );

  if (onClick) {
    return (
      <button aria-label={actionLabel ?? label} className={className} onClick={onClick} type="button">
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}

function ChartLegend({ data }: { data: Array<{ name: string; value: number }> }) {
  const money = useMoney();
  return (
    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
      {data.slice(0, 8).map((entry, index) => (
        <div key={entry.name} className="flex items-center justify-between gap-3 text-sm">
          <span className="flex min-w-0 items-center gap-2 text-titanium">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: chartColors[index % chartColors.length] }} />
            <span className="truncate">{entry.name}</span>
          </span>
          <span className="shrink-0 font-medium text-ink">{money.fmtUsd(entry.value)}</span>
        </div>
      ))}
    </div>
  );
}

function MoneyTooltip({
  active,
  label,
  payload,
}: {
  active?: boolean;
  label?: string;
  payload?: Array<{ color?: string; dataKey?: string; name?: string; value?: number }>;
}) {
  const money = useMoney();
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="glass-panel apple-card-sm px-3 py-2 text-sm">
      {label && <p className="mb-1 font-medium text-ink">{label}</p>}
      <div className="space-y-1">
        {payload.map((item) => (
          <p className="flex items-center justify-between gap-4 text-titanium" key={`${item.name ?? item.dataKey}-${item.value}`}>
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color ?? "var(--accent)" }} />
              {item.name ?? item.dataKey}
            </span>
            <span className="font-medium text-ink">{money.fmtUsd(Number(item.value ?? 0))}</span>
          </p>
        ))}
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

function formatDateOnly(dateValue: string, locale: Locale) {
  return parseDateOnly(dateValue).toLocaleDateString(locale === "zh" ? "zh-TW" : "en-US");
}

function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

type BudgetRow = {
  budget: MonthlyBudget;
  spent: number;
  remaining: number;
  percentUsed: number;
};

function getBudgetRows(budgets: MonthlyBudget[], transactions: CashflowTransaction[], locale: Locale): BudgetRow[] {
  return budgets
    .map((budget) => {
      const spent = transactions
        .filter((transaction) => transaction.transaction_type === "expense")
        .filter((transaction) => transaction.currency === budget.currency)
        .filter((transaction) => budget.category === totalBudgetCategory || transaction.category === budget.category)
        .filter((transaction) => transaction.transaction_date.slice(0, 7) === budget.month.slice(0, 7))
        .reduce((sum, transaction) => sum + transaction.amount, 0);

      return {
        budget,
        spent,
        remaining: budget.amount - spent,
        percentUsed: budget.amount > 0 ? (spent / budget.amount) * 100 : 0,
      };
    })
    .sort((a, b) => {
      if (a.remaining < 0 && b.remaining >= 0) return -1;
      if (a.remaining >= 0 && b.remaining < 0) return 1;
      return getCategoryLabel(a.budget.category, locale).localeCompare(getCategoryLabel(b.budget.category, locale));
    });
}

function formatBudgetLimitTotal(rows: BudgetRow[], money: MoneyFmt) {
  return formatCurrencyBuckets(money,
    rows.reduce<Record<Currency, number>>((acc, row) => {
      acc[row.budget.currency] = (acc[row.budget.currency] ?? 0) + row.budget.amount;
      return acc;
    }, emptyCurrencyBuckets()),
  );
}

function formatBudgetSpentTotal(rows: BudgetRow[], money: MoneyFmt) {
  return formatCurrencyBuckets(money,
    rows.reduce<Record<Currency, number>>((acc, row) => {
      acc[row.budget.currency] = (acc[row.budget.currency] ?? 0) + row.spent;
      return acc;
    }, emptyCurrencyBuckets()),
  );
}

function getYearlyCashflowOverview(
  transactions: CashflowTransaction[],
  recurringExpenses: RecurringExpense[],
  debts: Debt[],
): MonthlyCashflowOverview {
  const currentYear = new Date().getFullYear();
  const income = emptyCurrencyBuckets();
  const expenses = emptyCurrencyBuckets();
  const recurring = emptyCurrencyBuckets();
  const debtPayments = emptyCurrencyBuckets();

  transactions
    .filter((transaction) => parseDateOnly(transaction.transaction_date).getFullYear() === currentYear)
    .forEach((transaction) => {
      if (transaction.transaction_type === "income") {
        income[transaction.currency] += transaction.amount;
      } else {
        expenses[transaction.currency] += transaction.amount;
      }
    });

  recurringExpenses.forEach((expense) => {
    const annualAmount = expense.frequency === "monthly" ? expense.amount * 12 : expense.amount;
    recurring[expense.currency] += annualAmount;
  });

  debts.forEach((debt) => {
    debtPayments[debt.currency] += debt.minimum_payment * 12;
  });

  const leftover = emptyCurrencyBuckets();
  (Object.keys(leftover) as Currency[]).forEach((currency) => {
    leftover[currency] = income[currency] - expenses[currency] - recurring[currency] - debtPayments[currency];
  });

  const incomeTotal = currencyBucketTotal(income);
  const fixedTotal = currencyBucketTotal(recurring) + currencyBucketTotal(debtPayments);

  return {
    income,
    expenses,
    recurring,
    debtPayments,
    leftover,
    pressureRatio: incomeTotal > 0 ? (fixedTotal / incomeTotal) * 100 : 0,
  };
}

function hasCurrencyValue(values: CurrencyBuckets) {
  return Object.values(values).some((value) => Math.abs(value) > 0.000001);
}

function formatPressureRatio(overview: MonthlyCashflowOverview) {
  if (!hasCurrencyValue(overview.income)) return "N/A";
  return `${overview.pressureRatio.toFixed(1)}%`;
}

function getDebtPrincipalUsd(debts: Debt[], twdToUsd: CurrencyFxInput) {
  return debts
    .filter((debt) => debt.is_active)
    .reduce((sum, debt) => sum + currencyAmountToUsd(debt.remaining_principal, debt.currency, twdToUsd), 0);
}

function getMonthlyCashflowChartData(transactions: CashflowTransaction[], twdToUsd: CurrencyFxInput, locale: Locale) {
  const monthKeys = getRecentMonthKeys(6);
  const rows = monthKeys.map((monthKey) => ({
    expense: 0,
    income: 0,
    label: formatMonthKey(monthKey, locale),
    monthKey,
  }));

  const rowMap = new Map(rows.map((row) => [row.monthKey, row]));
  transactions.forEach((transaction) => {
    const monthKey = transaction.transaction_date.slice(0, 7);
    const row = rowMap.get(monthKey);
    if (!row) return;
    const value = currencyAmountToUsd(transaction.amount, transaction.currency, twdToUsd);
    if (transaction.transaction_type === "income") row.income += value;
    else row.expense += value;
  });

  return rows;
}

function getExpenseCategoryChartData(transactions: CashflowTransaction[], twdToUsd: CurrencyFxInput, locale: Locale) {
  const totals = transactions
    .filter((transaction) => transaction.transaction_type === "expense")
    .filter((transaction) => isSameMonth(transaction.transaction_date))
    .reduce<Map<string, number>>((acc, transaction) => {
      const current = acc.get(transaction.category) ?? 0;
      acc.set(transaction.category, current + currencyAmountToUsd(transaction.amount, transaction.currency, twdToUsd));
      return acc;
    }, new Map());

  return [...totals.entries()]
    .map(([category, value]) => ({ name: getCategoryLabel(category, locale), value }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
}

function getFixedExpenseTrendData(expenses: RecurringExpense[], twdToUsd: CurrencyFxInput, locale: Locale) {
  const monthKeys = getFutureMonthKeys(6);
  return monthKeys.map((monthKey) => {
    const value = expenses
      .filter((expense) => expense.is_active)
      .reduce((sum, expense) => {
        const amountUsd = currencyAmountToUsd(expense.amount, expense.currency, twdToUsd);
        if (expense.frequency === "monthly") return sum + amountUsd;
        return expense.next_due_date.slice(0, 7) === monthKey ? sum + amountUsd : sum;
      }, 0);

    return {
      label: formatMonthKey(monthKey, locale),
      monthKey,
      value,
    };
  });
}

function getSubscriptionAnnualizedData(expenses: RecurringExpense[], twdToUsd: CurrencyFxInput) {
  return expenses
    .filter((expense) => expense.is_active && expense.is_subscription)
    .map((expense) => ({
      name: expense.name,
      value: currencyAmountToUsd(expense.frequency === "monthly" ? expense.amount * 12 : expense.amount, expense.currency, twdToUsd),
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);
}

function getDebtDeclineData(debts: Debt[], twdToUsd: CurrencyFxInput, locale: Locale) {
  const activeDebts = debts.filter((debt) => debt.is_active);
  const totalPrincipal = activeDebts.reduce((sum, debt) => sum + currencyAmountToUsd(debt.remaining_principal, debt.currency, twdToUsd), 0);
  const monthlyPayment = activeDebts.reduce((sum, debt) => sum + currencyAmountToUsd(debt.minimum_payment, debt.currency, twdToUsd), 0);
  let remaining = totalPrincipal;

  return getFutureMonthKeys(12).map((monthKey, index) => {
    if (index > 0) remaining = Math.max(0, remaining - monthlyPayment);
    return {
      label: formatMonthKey(monthKey, locale),
      monthKey,
      value: remaining,
    };
  });
}

function getNetWorthTrendData(transactions: CashflowTransaction[], currentNetWorthUsd: number, twdToUsd: CurrencyFxInput, locale: Locale) {
  const monthKeys = getRecentMonthKeys(6);
  const monthlyNet = new Map(monthKeys.map((monthKey) => [monthKey, 0]));

  transactions.forEach((transaction) => {
    const monthKey = transaction.transaction_date.slice(0, 7);
    if (!monthlyNet.has(monthKey)) return;
    const sign = transaction.transaction_type === "income" ? 1 : -1;
    monthlyNet.set(monthKey, (monthlyNet.get(monthKey) ?? 0) + currencyAmountToUsd(transaction.amount, transaction.currency, twdToUsd) * sign);
  });

  const totalRecordedNet = [...monthlyNet.values()].reduce((sum, value) => sum + value, 0);
  let runningValue = currentNetWorthUsd - totalRecordedNet;

  return monthKeys.map((monthKey) => {
    runningValue += monthlyNet.get(monthKey) ?? 0;
    return {
      label: formatMonthKey(monthKey, locale),
      monthKey,
      value: runningValue,
    };
  });
}

function getRecentMonthKeys(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
    return toMonthKey(date);
  });
}

function getFutureMonthKeys(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() + index, 1);
    return toMonthKey(date);
  });
}

function toMonthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthKey(monthKey: string, locale: Locale) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(locale === "zh" ? "zh-TW" : "en-US", {
    month: "short",
  });
}

function formatMonthYearKey(monthKey: string, locale: Locale) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(locale === "zh" ? "zh-TW" : "en-US", {
    month: "long",
    year: "numeric",
  });
}

function compactUsd(value: number) {
  return new Intl.NumberFormat("en-US", {
    compactDisplay: "short",
    maximumFractionDigits: 1,
    notation: "compact",
    style: "currency",
    currency: "USD",
  }).format(value);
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

function NumericInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      className="input-control focus-ring w-full px-3 text-ink"
      inputMode="decimal"
      placeholder="0"
      type="text"
      value={value}
      onChange={(event) => {
        const next = sanitizeNumericInput(event.target.value, true);
        if (next !== null) onChange(next);
      }}
    />
  );
}

function Field({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-titanium">{label}</span>
      {children}
    </label>
  );
}
