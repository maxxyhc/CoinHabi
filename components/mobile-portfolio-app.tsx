"use client";

import type { CardReminderProps } from "./card-reminders";
import { SettingsPage } from "./settings-page";
import { CardWallet } from "./card-wallet";
import { CashflowFlow } from "./cashflow-flow";
import { LedgerFridge, LedgerPlanner, LedgerStyleSwitch, type LedgerSection } from "./ledger-scenes";
import { MonthReceipt } from "./month-receipt";
import { TodayMovers, UpcomingPayments, type UpcomingPayment } from "./home-summary";
import { getMoneyLeft } from "@/lib/financial-summary";
import { ledgerCopy, ledgerStyles, type LedgerStyle } from "@/lib/ledger-copy";
import { buildPaymentSchedule, localDateKey } from "@/lib/payment-schedule";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Settings,
  LayoutDashboard,
  Languages,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Trash2,
  TrendingDown,
  WalletCards,
  X,
} from "lucide-react";
import clsx from "clsx";
import { expenseCategoryLabel } from "@/lib/expense-categories";
import { HoldingForm } from "@/components/holding-form";
import { MobileAddHoldingSheet } from "@/components/mobile-add-holding-sheet";
import { MobileRecordSheet } from "@/components/mobile-record-sheet";
import {
  InvestmentHistoryPanel,
  InvestmentPerformancePanel,
  InvestmentSaleModal,
  getRecordSaleLabel,
} from "@/components/investment-ledger";
import { HoldingWheel } from "@/components/holding-wheel";
import { getDictionary, localeNames, localeOrder, tx } from "@/lib/i18n";
import { HealthReport } from "@/components/health-report";
import { MoneyProvider, useMoney } from "@/components/money-context";
import { LedgerCurrencySelect } from "@/components/ledger-ui";
import { createLedgerMoney, createMoney, type MoneyFmt } from "@/lib/money";
import { tapLight } from "@/lib/haptics";
import {
  aggregateHoldingsForOverview,
  getPortfolioTotals,
  type CurrencyFxInput,
} from "@/lib/calculations";
import type {
  AssetType,
  CashflowTransaction,
  CashflowTransactionInput,
  CashflowType,
  Currency,
  Debt,
  DebtInput,
  DebtType,
  EnrichedHolding,
  Holding,
  HoldingInput,
  InvestmentPerformance,
  InvestmentSaleInput,
  InvestmentTransaction,
  Locale,
  MonthlyBudget,
  RecurringExpense,
  RecurringExpenseInput,
} from "@/lib/types";

type MobileTab = "home" | "holdings" | "cashflow" | "analysis" | "more";

type MobilePortfolioAppProps = {
  budgets: MonthlyBudget[];
  cashflowForm: CashflowTransactionInput;
  debtForm: DebtInput;
  cardReminders: CardReminderProps["cardReminders"];
  nativePlatform: CardReminderProps["nativePlatform"];
  onCardRemindersChange: CardReminderProps["onCardRemindersChange"];
  onSaveCard: CardReminderProps["onSaveCard"];
  debts: Debt[];
  demo: boolean;
  editingHolding: boolean;
  editingWalletHolding: EnrichedHolding | null;
  enriched: EnrichedHolding[];
  error: string;
  form: HoldingInput;
  locale: Locale;
  portfolioName: string;
  recurringExpenses: RecurringExpense[];
  recurringForm: RecurringExpenseInput;
  fxStatus?: React.ReactNode;
  refreshedAt?: string;
  refreshing: boolean;
  transactions: CashflowTransaction[];
  investmentPerformance: InvestmentPerformance;
  investmentTransactions: InvestmentTransaction[];
  biometricAvailable: boolean;
  biometricLock: boolean;
  displayCurrency: Currency;
  ledgerCurrency: Currency;
  onLedgerCurrencyChange: (currency: Currency) => void;
  fx: CurrencyFxInput;
  userEmail: string;
  userId: string;
  onBiometricLockChange: (next: boolean) => void;
  onDeleteHolding: (id: string) => void;
  onEditHolding: (holding: Holding) => void;
  onSellHolding: (holding: EnrichedHolding) => void;
  onCloseSale: () => void;
  onRecordSale: (input: InvestmentSaleInput) => Promise<void>;
  sellingHolding: EnrichedHolding | null;
  editingDebt: boolean;
  editingRecurring: boolean;
  editingCashflowId: string | null;
  onEditCashflow: (transaction: CashflowTransaction) => void;
  onDeleteCashflow: (id: string, ask?: boolean) => Promise<boolean>;
  onDeleteDebt: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
  onEditDebt: (debt: Debt) => void;
  onEditRecurring: (expense: RecurringExpense) => void;
  onDisplayCurrencyChange: (currency: Currency) => void;
  onHoldingsChanged: () => Promise<void>;
  onLocaleChange: (locale: Locale) => void;
  onPortfolioNameChange: (name: string) => void;
  onRefresh: () => void;
  onResetCashflow: () => void;
  onResetDebt: () => void;
  onResetHolding: () => void;
  onResetRecurring: () => void;
  onSaveCashflow: (record: CashflowTransactionInput) => Promise<string | false>;
  onSaveDebt: (event: React.FormEvent<HTMLFormElement>) => void;
  onSaveHolding: (event: React.FormEvent<HTMLFormElement>) => Promise<boolean>;
  savingHolding: boolean;
  onSaveRecurring: (event: React.FormEvent<HTMLFormElement>) => void;
  onDeleteAccount: () => Promise<void>;
  onSignOut: () => void;
  onUpdateCashflow: <K extends keyof CashflowTransactionInput>(
    key: K,
    value: CashflowTransactionInput[K],
  ) => void;
  onUpdateDebt: <K extends keyof DebtInput>(
    key: K,
    value: DebtInput[K],
  ) => void;
  onUpdateHolding: <K extends keyof HoldingInput>(
    key: K,
    value: HoldingInput[K],
  ) => void;
  onUpdateRecurring: <K extends keyof RecurringExpenseInput>(
    key: K,
    value: RecurringExpenseInput[K],
  ) => void;
};

export function MobilePortfolioApp(props: MobilePortfolioAppProps) {
  const {
    cashflowForm,
    debtForm,
    debts,
    demo,
    enriched,
    error,
    form,
    locale,
    portfolioName,
    recurringExpenses,
    recurringForm,
    refreshedAt,
    refreshing,
    transactions,
    investmentPerformance,
    investmentTransactions,
    biometricAvailable,
    biometricLock,
    displayCurrency,
    ledgerCurrency,
    fx,
    userEmail,
    userId,
  } = props;
  const money = useMemo<MoneyFmt>(() => createMoney(displayCurrency, fx), [displayCurrency, fx]);
  const ledgerMoney = useMemo<MoneyFmt>(() => createLedgerMoney(ledgerCurrency, fx), [ledgerCurrency, fx]);
  const [tab, setTab] = useState<MobileTab>("cashflow");
  const [holdingSheet, setHoldingSheet] = useState<"add" | "edit" | null>(null);
  const [cashflowSheet, setCashflowSheet] = useState(false);
  const closeCashflowSheet = useCallback(() => setCashflowSheet(false), []);
  const [recurringSheet, setRecurringSheet] = useState(false);
  const [debtSheet, setDebtSheet] = useState(false);
  const [nameSheet, setNameSheet] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const overview = useMemo(
    () => aggregateHoldingsForOverview(enriched),
    [enriched],
  );
  const totals = useMemo(() => getPortfolioTotals(enriched), [enriched]);

  function selectTab(next: MobileTab) {
    tapLight();
    setTab(next);
    scrollContainerRef.current?.scrollTo({ behavior: "smooth", top: 0 });
  }

  return (
    <MoneyProvider money={money}>
    <main className="mobile-app flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-[var(--page)]">
      <MobileHeader
        locale={locale}
        portfolioName={portfolioName}
        refreshedAt={refreshedAt}
        refreshing={refreshing}
        tab={tab}
        onEditName={() => setNameSheet(true)}
        onLocaleChange={props.onLocaleChange}
        onRefresh={props.onRefresh}
      />

      <div
        className="mobile-app-scroll min-h-0 w-full flex-1 px-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))] pt-4"
        ref={scrollContainerRef}
      >
        <div className="mx-auto max-w-lg">
        {props.fxStatus}
        {error && (
          <div className="mb-4 rounded-2xl border border-rose/25 bg-rose/10 p-3 text-sm text-rose">
            {error}
          </div>
        )}

        {tab === "home" && (
          <MobileHome
            costHoldings={enriched}
            investmentPerformance={investmentPerformance}
            locale={locale}
            debts={debts}
            overview={overview}
            recurringExpenses={recurringExpenses}
            totals={totals}
            transactions={transactions}
            onAddCashflow={() => {
              props.onResetCashflow();
              setCashflowSheet(true);
            }}
            onAddHolding={() => {
              props.onResetHolding();
              setHoldingSheet("add");
            }}
            onOpenHoldings={() => selectTab("holdings")}
            onOpenLedger={() => selectTab("cashflow")}
          />
        )}

        {tab === "holdings" && (
          <MobileHoldings
            demo={demo}
            holdings={enriched}
            investmentTransactions={investmentTransactions}
            locale={locale}
            onAdd={() => {
              props.onResetHolding();
              setHoldingSheet("add");
            }}
            onDelete={props.onDeleteHolding}
            onEdit={(holding) => {
              props.onEditHolding(holding);
              setHoldingSheet("edit");
            }}
            onSell={props.onSellHolding}
          />
        )}

        {tab === "cashflow" && (
          <MoneyProvider money={ledgerMoney}>
          <MobileCashflow
            ledgerCurrency={ledgerCurrency}
            onLedgerCurrencyChange={props.onLedgerCurrencyChange}
            onEditTransaction={(transaction) => {
              props.onEditCashflow(transaction);
              setCashflowSheet(true);
            }}
            onDeleteTransaction={props.onDeleteCashflow}
            assetValue={totals.totalValue}
            budgets={props.budgets}
            debts={debts}
            demo={demo}
            locale={locale}
            recurringExpenses={recurringExpenses}
            transactions={transactions}
            onDeleteDebt={props.onDeleteDebt}
            onDeleteRecurring={props.onDeleteRecurring}
            onEditDebt={(debt) => {
              props.onEditDebt(debt);
              setDebtSheet(true);
            }}
            onEditRecurring={(expense) => {
              props.onEditRecurring(expense);
              setRecurringSheet(true);
            }}
            onAdd={(type, date) => {
              props.onResetCashflow();
              props.onUpdateCashflow("transaction_type", type);
              if (date) props.onUpdateCashflow("transaction_date", date);
              setCashflowSheet(true);
            }}
            onAddDebt={() => {
              props.onResetDebt();
              setDebtSheet(true);
            }}
            onAddRecurring={() => {
              props.onResetRecurring();
              setRecurringSheet(true);
            }}
          />
          </MoneyProvider>
        )}

        {tab === "analysis" && (
          <HealthReport demo={demo} holdings={overview} locale={locale} performance={investmentPerformance} />
        )}

        {tab === "more" && (
          <SettingsPage
            cardReminders={props.cardReminders}
            debts={debts}
            nativePlatform={props.nativePlatform}
            onCardRemindersChange={props.onCardRemindersChange}
            onDeleteDebt={props.onDeleteDebt}
            onSaveCard={props.onSaveCard}
            ledgerCurrency={ledgerCurrency}
            userId={userId}
            biometricAvailable={biometricAvailable}
            biometricLock={biometricLock}
            demo={demo}
            displayCurrency={displayCurrency}
            locale={locale}
            portfolioName={portfolioName}
            userEmail={userEmail}
            onBiometricLockChange={props.onBiometricLockChange}
            onDisplayCurrencyChange={props.onDisplayCurrencyChange}
            onPortfolioNameChange={props.onPortfolioNameChange}
            onLocaleChange={props.onLocaleChange}
            onDeleteAccount={props.onDeleteAccount}
            onSignOut={props.onSignOut}
          />
        )}
        </div>
      </div>

      <MobileBottomNav active={tab} locale={locale} onSelect={selectTab} />

      {holdingSheet && (holdingSheet === "edit" ? (
        <MobileSheet title={tx(locale, "Edit holding")} onClose={() => setHoldingSheet(null)}>
          <HoldingForm
            editing
            error={error}
            form={form}
            locale={locale}
            saving={props.savingHolding}
            walletHolding={props.editingWalletHolding}
            onSave={async (event) => {
              if (await props.onSaveHolding(event)) setHoldingSheet(null);
            }}
            onUpdate={props.onUpdateHolding}
          />
        </MobileSheet>
      ) : (
        <MobileAddHoldingSheet
          demo={demo}
          error={error}
          form={form}
          holdings={enriched}
          locale={locale}
          saving={props.savingHolding}
          userId={userId}
          onClose={() => setHoldingSheet(null)}
          onHoldingsChanged={props.onHoldingsChanged}
          onReset={props.onResetHolding}
          onSave={props.onSaveHolding}
          onUpdate={props.onUpdateHolding}
        />
      ))}

      {cashflowSheet && (
        <MobileRecordSheet
          editing={Boolean(props.editingCashflowId)}
          error={error}
          initial={cashflowForm}
          locale={locale}
          onClose={closeCashflowSheet}
          onDelete={async () => {
            if (props.editingCashflowId && await props.onDeleteCashflow(props.editingCashflowId)) setCashflowSheet(false);
          }}
          onSave={props.onSaveCashflow}
          onUndo={(id) => props.onDeleteCashflow(id, false)}
        />
      )}

      {recurringSheet && (
        <MobileRecurringSheet
          editing={props.editingRecurring}
          form={recurringForm}
          locale={locale}
          onClose={() => setRecurringSheet(false)}
          onSave={props.onSaveRecurring}
          onUpdate={props.onUpdateRecurring}
        />
      )}

      {debtSheet && (
        <MobileDebtSheet
          editing={props.editingDebt}
          form={debtForm}
          locale={locale}
          onClose={() => setDebtSheet(false)}
          onSave={props.onSaveDebt}
          onUpdate={props.onUpdateDebt}
        />
      )}

      {nameSheet && (
        <MobileNameSheet
          locale={locale}
          portfolioName={portfolioName}
          onClose={() => setNameSheet(false)}
          onSave={(name) => {
            props.onPortfolioNameChange(name);
            setNameSheet(false);
          }}
        />
      )}
      {props.sellingHolding && (
        <InvestmentSaleModal
          holding={props.sellingHolding}
          locale={locale}
          onClose={props.onCloseSale}
          onSubmit={props.onRecordSale}
        />
      )}
    </main>
    </MoneyProvider>
  );
}

function MobileHeader({
  locale,
  portfolioName,
  refreshedAt,
  refreshing,
  tab,
  onEditName,
  onLocaleChange,
  onRefresh,
}: {
  locale: Locale;
  portfolioName: string;
  refreshedAt?: string;
  refreshing: boolean;
  tab: MobileTab;
  onEditName: () => void;
  onLocaleChange: (locale: Locale) => void;
  onRefresh: () => void;
}) {
  const homeTitle = portfolioName
    ? portfolioName
    : tx(locale, "My finances");
  const titles: Record<MobileTab, string> = {
    home: homeTitle,
    holdings: tx(locale, "Holdings"),
    cashflow: tx(locale, "Cashflow"),
    analysis: getDictionary(locale).analysis,
    more: getDictionary(locale).settings,
  };

  return (
    <header className="sticky top-0 z-30 bg-[color-mix(in_srgb,var(--page)_86%,transparent)] px-4 pb-2.5 pt-[max(0.7rem,env(safe-area-inset-top))] backdrop-blur-2xl">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-[19px] font-semibold tracking-[-0.03em] text-ink">
              {titles[tab]}
            </h1>
            {tab === "home" && (
              <button
                aria-label={tx(locale, "Edit portfolio name")}
                className="focus-ring flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-titanium"
                onClick={onEditName}
                type="button"
              >
                <Pencil size={13} />
              </button>
            )}
          </div>
          {refreshedAt && (
            <p className="mt-0.5 truncate text-[10px] text-titanium">
              {tx(locale, "Updated")} {new Date(refreshedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <label className="focus-within:ring-2 focus-within:ring-[var(--accent)]/35 relative flex h-9 min-w-[104px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-line bg-[var(--surface-raised)] px-3">
            <Languages aria-hidden="true" className="shrink-0 text-[var(--accent)]" size={15} />
            <span className="text-[11px] font-semibold text-ink">{localeNames[locale]}</span>
            <select
              aria-label={tx(locale, "Language")}
              title={localeNames[locale]}
              className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
              value={locale}
              onChange={(event) => onLocaleChange(event.target.value as Locale)}
            >
              {localeOrder.map((item) => <option key={item} value={item}>{localeNames[item]}</option>)}
            </select>
          </label>
          <button
            aria-label={tx(locale, "Refresh prices")}
            className="focus-ring flex h-9 w-9 items-center justify-center rounded-full border border-line bg-[var(--surface-raised)] text-[var(--accent)]"
            onClick={onRefresh}
            type="button"
          >
            <RefreshCw className={clsx(refreshing && "animate-spin")} size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}

function MobileHome({
  costHoldings,
  debts,
  investmentPerformance,
  locale,
  overview,
  recurringExpenses,
  totals,
  transactions,
  onAddCashflow,
  onAddHolding,
  onOpenHoldings,
  onOpenLedger,
}: {
  costHoldings: EnrichedHolding[];
  debts: Debt[];
  investmentPerformance: InvestmentPerformance;
  locale: Locale;
  overview: EnrichedHolding[];
  recurringExpenses: RecurringExpense[];
  totals: ReturnType<typeof getPortfolioTotals>;
  transactions: CashflowTransaction[];
  onAddCashflow: () => void;
  onAddHolding: () => void;
  onOpenHoldings: () => void;
  onOpenLedger: () => void;
}) {
  return (
    <div className="space-y-4">
      <CardWallet
        costHoldings={costHoldings}
        holdings={overview}
        locale={locale}
        totals={totals}
        onAddHolding={onAddHolding}
        onOpenHoldings={onOpenHoldings}
      />

      <div className="grid grid-cols-2 gap-3">
        <QuickAction
          icon={<ReceiptText size={17} />}
          label={tx(locale, "Add transaction")}
          onClick={onAddCashflow}
        />
        <QuickAction
          icon={<WalletCards size={17} />}
          label={tx(locale, "Add holding")}
          onClick={onAddHolding}
        />
      </div>

      <CashflowFlow locale={locale} transactions={transactions} />
      <UpcomingPayments locale={locale} payments={upcomingPayments(new Date(), recurringExpenses, debts)} onOpenLedger={onOpenLedger} />
      <TodayMovers holdings={overview} locale={locale} />
      <InvestmentPerformancePanel compact locale={locale} performance={investmentPerformance} />
    </div>
  );
}

/** Uses the calendar's due-date rules, so home and ledger always agree. */
export function upcomingPayments(today: Date, recurringExpenses: RecurringExpense[], debts: Debt[]): UpcomingPayment[] {
  const days = Array.from({ length: 30 }, (_, index) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + index));
  const schedule = buildPaymentSchedule(days, recurringExpenses, debts);
  const payments = days.flatMap((date, daysAway) => {
    const due = schedule.get(localDateKey(date));
    if (!due) return [];
    return [
      ...due.recurring.map((item) => ({ amount: item.amount, currency: item.currency, date, daysAway, id: item.id, name: item.name })),
      ...due.debts.map((item) => ({ amount: item.minimum_payment, currency: item.currency, date, daysAway, id: item.id, name: item.name })),
    ];
  });
  // Around February a monthly item can fall due twice within 30 days; keep the first.
  return payments.filter((item, index) => payments.findIndex((other) => other.id === item.id) === index);
}

function MobileHoldings({
  demo,
  holdings,
  investmentTransactions,
  locale,
  onAdd,
  onDelete,
  onEdit,
  onSell,
}: {
  demo: boolean;
  holdings: EnrichedHolding[];
  investmentTransactions?: InvestmentTransaction[];
  locale: Locale;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onEdit: (holding: Holding) => void;
  onSell?: (holding: EnrichedHolding) => void;
}) {
  const t = getDictionary(locale);

  function holdingActions(holding: EnrichedHolding) {
    if (demo || holding.id.startsWith("overview:")) return null;
    return (
      <div className={clsx("grid gap-2", holding.source_kind !== "wallet" && onSell ? "grid-cols-3" : "grid-cols-2")}>
        {holding.source_kind !== "wallet" && onSell && (
          <button
            className="focus-ring flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-rose/30 bg-rose/10 text-sm font-semibold text-rose transition hover:bg-rose/20"
            onClick={() => onSell(holding)}
            type="button"
          >
            <TrendingDown size={14} />
            {getRecordSaleLabel(locale)}
          </button>
        )}
        <button
          className="focus-ring flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-[var(--surface-muted)] text-sm font-semibold text-ink transition hover:bg-white/10"
          onClick={() => onEdit(holding)}
          type="button"
        >
          <Pencil size={14} />
          {tx(locale, "Edit")}
        </button>
        {holding.source_kind !== "wallet" && (
          <button
            className="focus-ring flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-rose/30 bg-rose/10 text-sm font-semibold text-rose transition hover:bg-rose/20"
            onClick={() => onDelete(holding.id)}
            type="button"
          >
            <Trash2 size={14} />
            {tx(locale, "Delete holding")}
          </button>
        )}
      </div>
    );
  }

  const groupDefinitions: Array<{ label: string; type: AssetType }> = [
      { label: t.stock, type: "stock" },
      { label: tx(locale, "US stocks"), type: "us_stock" },
      { label: tx(locale, "Taiwan stocks"), type: "tw_stock" },
      { label: tx(locale, "Crypto"), type: "crypto" },
    ];
  return (
    <div className="space-y-4">
      <button
        className="focus-ring primary-button flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-semibold"
        onClick={onAdd}
        type="button"
      >
        <Plus size={19} />
        {tx(locale, "Add holding")}
      </button>

      <HoldingWheel
        groups={groupDefinitions}
        holdings={holdings}
        locale={locale}
        renderActions={(holding) => {
          const actions = holdingActions(holding);
          return actions && <div className="mt-4">{actions}</div>;
        }}
        transactions={investmentTransactions}
      />

      {investmentTransactions && (
        <InvestmentHistoryPanel collapsed compact locale={locale} transactions={investmentTransactions} />
      )}
    </div>
  );
}

export const moneyLeftCopy: Record<Locale, { left: string; over: string; income: string; budget: string; tapForHistory: string }> = {
  en: { left: "Left to spend", over: "Overspent", income: "Of income", budget: "Of budget", tapForHistory: "View entries" },
  es: { left: "Disponible este mes", over: "Exceso de gasto", income: "De ingresos", budget: "Del presupuesto", tapForHistory: "Ver registros" },
  ja: { left: "今月使える残り", over: "使いすぎ", income: "収入", budget: "予算", tapForHistory: "明細を見る" },
  ko: { left: "이번 달 남은 돈", over: "초과 지출", income: "수입", budget: "예산", tapForHistory: "내역 보기" },
  zh: { left: "本月還能花", over: "本月超支", income: "收入", budget: "預算", tapForHistory: "查看明細" },
};

function MobileCashflow({
  ledgerCurrency,
  onLedgerCurrencyChange,
  onEditTransaction,
  onDeleteTransaction,
  assetValue,
  budgets,
  debts,
  demo,
  locale,
  recurringExpenses,
  transactions,
  onAdd,
  onAddDebt,
  onAddRecurring,
  onDeleteDebt,
  onDeleteRecurring,
  onEditDebt,
  onEditRecurring,
}: {
  assetValue: number;
  budgets: MonthlyBudget[];
  debts: Debt[];
  demo: boolean;
  locale: Locale;
  recurringExpenses: RecurringExpense[];
  transactions: CashflowTransaction[];
  onAdd: (type: CashflowType, date?: string) => void;
  onAddDebt: () => void;
  onAddRecurring: () => void;
  onDeleteDebt: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
  onEditDebt: (debt: Debt) => void;
  onEditRecurring: (expense: RecurringExpense) => void;
  ledgerCurrency: Currency;
  onLedgerCurrencyChange: (currency: Currency) => void;
  onEditTransaction: (transaction: CashflowTransaction) => void;
  onDeleteTransaction: (id: string) => Promise<boolean>;
}) {
  const money = useMoney();
  const zh = locale === "zh";
  const [section, setSection] = useState<LedgerSection>("transactions");
  const [style, setStyle] = useState<LedgerStyle>(() => {
    const stored = window.localStorage.getItem("ledgerStyle");
    return ledgerStyles.find((item) => item === stored) ?? "fridge";
  });
  const todayKey = localDateKey(new Date());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const currentMonthKey = todayKey.slice(0, 7);
  const currentMonthTransactions = transactions.filter(
    (transaction) => transaction.transaction_date.slice(0, 7) === currentMonthKey,
  );
  const currentMonthExpenses = currentMonthTransactions
    .filter((transaction) => transaction.transaction_type === "expense")
    .sort((a, b) => {
      const dateOrder = b.transaction_date.localeCompare(a.transaction_date);
      return dateOrder || b.created_at.localeCompare(a.created_at);
    });
  const moneyLeft = getMoneyLeft(transactions, budgets, currentMonthKey, money.fx);
  const leftCopy = moneyLeftCopy[locale];
  const [expenseHistoryOpen, setExpenseHistoryOpen] = useState(false);

  const Scene = style === "fridge" ? LedgerFridge : LedgerPlanner;

  function selectDate(date: string) {
    setSelectedDate(date);
    setCalendarMonth(new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, 1));
  }

  return (
    <div>
      {/* Only Chinese uses the handwriting font. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {locale === "zh" && <link href="https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@400;700&display=swap" rel="stylesheet" />}
      <Scene
        assetValue={assetValue}
        currencySelect={<LedgerCurrencySelect inline locale={locale} value={ledgerCurrency} onChange={onLedgerCurrencyChange} />}
        debts={debts}
        demo={demo}
        left={{
          amount: money.fmtUsd(Math.abs(moneyLeft.left)),
          basis: `${moneyLeft.basis === "budget" ? leftCopy.budget : leftCopy.income} ${money.fmtUsd(moneyLeft.available)}`,
          label: moneyLeft.left < 0 ? leftCopy.over : leftCopy.left,
          over: moneyLeft.left < 0,
          spent: ledgerCopy[locale].spent(money.fmtUsd(moneyLeft.spent)),
        }}
        locale={locale}
        month={calendarMonth}
        receipt={(
          <MonthReceipt
            locale={locale}
            month={calendarMonth}
            recurringExpenses={recurringExpenses}
            selectedDate={selectedDate}
            transactions={transactions}
            onEdit={demo ? undefined : onEditTransaction}
          />
        )}
        recurringExpenses={recurringExpenses}
        section={section}
        selectedDate={selectedDate}
        styleSwitch={(
          <LedgerStyleSwitch
            locale={locale}
            style={style}
            onChange={(next) => {
              setStyle(next);
              window.localStorage.setItem("ledgerStyle", next);
            }}
          />
        )}
        transactions={transactions}
        onAdd={() => onAdd("expense", selectedDate)}
        onAddDebt={onAddDebt}
        onAddRecurring={onAddRecurring}
        onDeleteDebt={onDeleteDebt}
        onDeleteRecurring={onDeleteRecurring}
        onEditDebt={onEditDebt}
        onEditRecurring={onEditRecurring}
        onMonth={(offset) => {
          const next = localDateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + offset, 1));
          selectDate(next.slice(0, 7) === currentMonthKey ? todayKey : next);
        }}
        onOpenHistory={() => setExpenseHistoryOpen(true)}
        onSection={setSection}
        onSelectDate={selectDate}
      />

      {expenseHistoryOpen && (
        <MobileSheet title={tx(locale, "Monthly expense details")} onClose={() => setExpenseHistoryOpen(false)}>
          <div className="mb-4 flex items-end justify-between gap-3 rounded-[20px] bg-[var(--surface-muted)] p-4">
            <div>
              <p className="text-xs text-titanium">
                {new Date(`${currentMonthKey}-01T00:00:00`).toLocaleDateString(zh ? "zh-TW" : "en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-[-0.04em] text-rose">{money.fmtUsd(moneyLeft.spent)}</p>
            </div>
            <span className="rounded-full bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-medium text-titanium">
              {zh ? `共 ${currentMonthExpenses.length} 筆` : `${currentMonthExpenses.length} records`}
            </span>
          </div>
          {!currentMonthExpenses.length ? (
            <EmptyMobileState text={tx(locale, "No expenses recorded this month.")} />
          ) : (
            <div className="divide-y divide-line">
              {currentMonthExpenses.map((transaction) => (
                <article className="flex items-start justify-between gap-3 py-4" key={transaction.id}>
                  <div className="flex min-w-0 gap-3">
                    <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-rose/10 text-rose">
                      <span className="text-[9px] font-medium leading-none">
                        {new Date(`${transaction.transaction_date}T00:00:00`).toLocaleDateString(zh ? "zh-TW" : "en-US", { month: "short" })}
                      </span>
                      <span className="mt-0.5 text-sm font-bold leading-none">{Number(transaction.transaction_date.slice(8, 10))}</span>
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{transaction.description}</p>
                      <p className="mt-1 text-xs text-titanium">
                        {expenseCategoryLabel(transaction.category, locale)}
                      </p>
                      {transaction.notes && <p className="mt-1 line-clamp-2 text-xs text-titanium">{transaction.notes}</p>}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <p className="text-sm font-semibold text-rose">-{money.fmtAmountFull(transaction.amount, transaction.currency)}</p>
                    {!demo && (
                      <TransactionActions
                        label={transaction.description}
                        locale={locale}
                        onDelete={() => onDeleteTransaction(transaction.id)}
                        onEdit={() => {
                          setExpenseHistoryOpen(false);
                          onEditTransaction(transaction);
                        }}
                      />
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </MobileSheet>
      )}
    </div>
  );
}

function TransactionActions({ label, locale, onDelete, onEdit }: { label: string; locale: Locale; onDelete: () => void; onEdit: () => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded-full border border-line bg-[var(--surface-muted)] shadow-sm">
      <button
        aria-label={`${tx(locale, "Edit")} ${label}`}
        className="focus-ring grid h-8 w-9 place-items-center text-titanium transition hover:bg-white/10 hover:text-ink"
        onClick={onEdit}
        title={tx(locale, "Edit")}
        type="button"
      >
        <Pencil size={13} />
      </button>
      <button
        aria-label={`${tx(locale, "Delete")} ${label}`}
        className="focus-ring grid h-8 w-9 place-items-center border-l border-line text-rose transition hover:bg-rose/10"
        onClick={onDelete}
        title={tx(locale, "Delete")}
        type="button"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}

function MobileRecurringSheet({
  editing,
  form,
  locale,
  onClose,
  onSave,
  onUpdate,
}: {
  editing: boolean;
  form: RecurringExpenseInput;
  locale: Locale;
  onClose: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => void;
  onUpdate: <K extends keyof RecurringExpenseInput>(
    key: K,
    value: RecurringExpenseInput[K],
  ) => void;
}) {
  return (
    <MobileSheet title={editing ? tx(locale, "Edit recurring expense") : tx(locale, "Add recurring expense")} onClose={onClose}>
      <form className="space-y-4" onSubmit={onSave}>
        <MobileField label={tx(locale, "Name")}>
          <input className="input-control w-full px-3" value={form.name} onChange={(event) => onUpdate("name", event.target.value)} required />
        </MobileField>
        <MobileField label={`${tx(locale, "Amount")} · ${form.currency}`}>
          <input className="input-control w-full px-3 text-lg font-semibold" inputMode="decimal" placeholder="0" type="text" value={form.amount} onChange={(event) => {
            const next = cleanNumber(event.target.value);
            if (next !== null) onUpdate("amount", next);
          }} />
        </MobileField>
        <div className="grid grid-cols-2 gap-3">
          <MobileField label={tx(locale, "Frequency")}>
            <select className="input-control w-full px-3" value={form.frequency} onChange={(event) => onUpdate("frequency", event.target.value as RecurringExpenseInput["frequency"])}>
              <option value="monthly">{tx(locale, "Monthly")}</option>
              <option value="yearly">{tx(locale, "Yearly")}</option>
            </select>
          </MobileField>
          <MobileField label={tx(locale, "Next due")}>
            <input className="input-control w-full px-2" type="date" value={form.next_due_date} onChange={(event) => onUpdate("next_due_date", event.target.value)} required />
          </MobileField>
        </div>
        <MobileField label={tx(locale, "Category")}>
          <select className="input-control w-full px-3" value={form.category} onChange={(event) => onUpdate("category", event.target.value)}>
            <option value="subscription">{tx(locale, "Subscription")}</option>
            <option value="rent">{tx(locale, "Rent")}</option>
            <option value="insurance">{tx(locale, "Insurance")}</option>
            <option value="utilities">{tx(locale, "Utilities")}</option>
            <option value="phone">{tx(locale, "Phone")}</option>
            <option value="membership">{tx(locale, "Membership")}</option>
            <option value="other_recurring">{tx(locale, "Other")}</option>
          </select>
        </MobileField>
        <label className="flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-[var(--surface-muted)] px-4 text-sm text-ink">
          <input checked={form.is_subscription} onChange={(event) => onUpdate("is_subscription", event.target.checked)} type="checkbox" />
          {tx(locale, "This is a subscription")}
        </label>
        <label className="flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-[var(--surface-muted)] px-4 text-sm text-ink">
          <input checked={form.is_active} onChange={(event) => onUpdate("is_active", event.target.checked)} type="checkbox" />
          {tx(locale, "Active recurring payment")}
        </label>
        <button className="primary-button min-h-12 w-full rounded-full font-semibold" type="submit">
          {tx(locale, "Save recurring expense")}
        </button>
      </form>
    </MobileSheet>
  );
}

function MobileDebtSheet({
  editing,
  form,
  locale,
  onClose,
  onSave,
  onUpdate,
}: {
  editing: boolean;
  form: DebtInput;
  locale: Locale;
  onClose: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => void;
  onUpdate: <K extends keyof DebtInput>(key: K, value: DebtInput[K]) => void;
}) {
  const debtTypes: DebtType[] = ["mortgage", "car_loan", "student_loan", "credit_card", "personal_loan", "other"];
  return (
    <MobileSheet title={editing ? tx(locale, "Edit loan or debt") : tx(locale, "Add loan or debt")} onClose={onClose}>
      <form className="space-y-4" onSubmit={onSave}>
        <MobileField label={tx(locale, "Name")}>
          <input className="input-control w-full px-3" value={form.name} onChange={(event) => onUpdate("name", event.target.value)} required />
        </MobileField>
        <MobileField label={tx(locale, "Debt type")}>
          <select className="input-control w-full px-3" value={form.debt_type} onChange={(event) => onUpdate("debt_type", event.target.value as DebtType)}>
            {debtTypes.map((type) => <option key={type} value={type}>{debtTypeLabel(type, locale)}</option>)}
          </select>
        </MobileField>
        <MobileField label={tx(locale, "Lender")}>
          <input className="input-control w-full px-3" value={form.lender} onChange={(event) => onUpdate("lender", event.target.value)} />
        </MobileField>
        <div className="grid grid-cols-2 gap-3">
          <MobileNumericField label={tx(locale, "Original principal")} value={form.original_principal} onChange={(value) => onUpdate("original_principal", value)} />
          <MobileNumericField label={tx(locale, "Remaining balance")} value={form.remaining_principal} onChange={(value) => onUpdate("remaining_principal", value)} />
          <MobileNumericField label={tx(locale, "APR %")} value={form.interest_rate} onChange={(value) => onUpdate("interest_rate", value)} />
          <MobileNumericField label={tx(locale, "Minimum payment")} value={form.minimum_payment} onChange={(value) => onUpdate("minimum_payment", value)} />
        </div>
        <MobileField label={tx(locale, "Next payment")}>
          <input className="input-control w-full px-3" type="date" value={form.next_payment_date} onChange={(event) => onUpdate("next_payment_date", event.target.value)} required />
        </MobileField>
        <label className="flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-[var(--surface-muted)] px-4 text-sm text-ink">
          <input checked={form.is_active} onChange={(event) => onUpdate("is_active", event.target.checked)} type="checkbox" />
          {tx(locale, "Active debt")}
        </label>
        <button className="primary-button min-h-12 w-full rounded-full font-semibold" type="submit">
          {tx(locale, "Save debt")}
        </button>
      </form>
    </MobileSheet>
  );
}

function MobileNameSheet({
  locale,
  portfolioName,
  onClose,
  onSave,
}: {
  locale: Locale;
  portfolioName: string;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const [value, setValue] = useState(portfolioName);
  return (
    <MobileSheet title={tx(locale, "Name your portfolio")} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(value);
        }}
      >
        <MobileField label={tx(locale, "Name (up to 12 characters)")}>
          <input
            autoFocus
            className="input-control w-full px-3"
            maxLength={12}
            placeholder={tx(locale, "e.g. Max")}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </MobileField>
        {value.trim() && (
          <p className="rounded-2xl bg-[var(--accent-soft)] px-4 py-3 text-sm font-semibold text-[var(--accent)]">
            {value.trim().slice(0, 12)}
          </p>
        )}
        <p className="text-xs leading-5 text-titanium">
          {tx(locale, "Save with an empty name to restore the default title.")}
        </p>
        <button className="primary-button min-h-12 w-full rounded-full font-semibold" type="submit">
          {tx(locale, "Save name")}
        </button>
      </form>
    </MobileSheet>
  );
}

function MobileSheet({
  children,
  title,
  onClose,
}: {
  children: React.ReactNode;
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-sm">
      <section className="absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-[30px] border-t border-line bg-[var(--surface-raised)] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-ink">{title}</h2>
          <button className="focus-ring flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-muted)] text-titanium" onClick={onClose} type="button">
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function MobileBottomNav({
  active,
  locale,
  onSelect,
}: {
  active: MobileTab;
  locale: Locale;
  onSelect: (tab: MobileTab) => void;
}) {
  const items: Array<{ icon: React.ReactNode; id: MobileTab; label: string }> = [
    { id: "home", icon: <LayoutDashboard size={19} />, label: tx(locale, "Home") },
    { id: "holdings", icon: <WalletCards size={19} />, label: tx(locale, "Holdings") },
    { id: "cashflow", icon: <ReceiptText size={19} />, label: tx(locale, "Cashflow") },
    { id: "analysis", icon: <BarChart3 size={19} />, label: getDictionary(locale).analysis },
    { id: "more", icon: <Settings size={20} />, label: getDictionary(locale).settings },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 px-4 pb-[env(safe-area-inset-bottom)] pt-1.5">
      <div className="mx-auto grid max-w-lg grid-cols-5 rounded-[26px] border border-line bg-[color-mix(in_srgb,var(--surface-raised)_94%,transparent)] px-1.5 py-1 shadow-[var(--shadow)] backdrop-blur-2xl">
        {items.map((item) => (
          <button
            aria-current={active === item.id ? "page" : undefined}
            className={clsx(
              "focus-ring flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-medium transition",
              active === item.id ? "text-[var(--accent)]" : "text-titanium",
            )}
            key={item.id}
            onClick={() => onSelect(item.id)}
            type="button"
          >
            <span
              className={clsx(
                "flex h-7 min-w-11 items-center justify-center rounded-full transition",
                active === item.id && "bg-[var(--accent-soft)]",
              )}
            >
              {item.icon}
            </span>
            {item.label}
          </button>
        ))}
      </div>
    </nav>
  );
}

function QuickAction({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="focus-ring flex min-h-[58px] items-center gap-2.5 rounded-[20px] border border-line bg-[var(--surface-raised)] px-3.5 py-3 text-left shadow-[var(--shadow-soft)] transition active:scale-[0.98]"
      onClick={onClick}
      type="button"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">{icon}</span>
      <span className="text-[13px] font-semibold leading-4 text-ink">{label}</span>
    </button>
  );
}

function MobileField({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-medium text-titanium">{label}</span>
      {children}
    </label>
  );
}

function MobileNumericField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <MobileField label={label}>
      <input className="input-control w-full px-3" inputMode="decimal" type="text" value={value} onChange={(event) => {
        const next = cleanNumber(event.target.value);
        if (next !== null) onChange(next);
      }} />
    </MobileField>
  );
}

function EmptyMobileState({ text }: { text: string }) {
  return (
    <div className="rounded-[22px] border border-dashed border-line bg-[var(--surface-muted)] p-8 text-center text-sm text-titanium">
      {text}
    </div>
  );
}

function debtTypeLabel(type: DebtType, locale: Locale) {
  const labels: Record<DebtType, string> = {
    mortgage: "Mortgage",
    car_loan: "Car loan",
    student_loan: "Student loan",
    credit_card: "Credit card",
    personal_loan: "Personal loan",
    other: "Other",
  };
  return tx(locale, labels[type]);
}

function cleanNumber(value: string) {
  const normalized = value.replace(/,/g, "");
  return /^\d*(?:\.\d*)?$/.test(normalized) ? normalized : null;
}
