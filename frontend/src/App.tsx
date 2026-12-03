import { FormEvent, useEffect, useState } from "react";
import {
  ArrowDownLeft, ArrowUpRight, BarChart3, Bell, CalendarDays,
  Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, CreditCard,
  Download, Ellipsis, Filter, LayoutDashboard, LogOut, Menu, Moon, Plus,
  Search, Settings, ShieldCheck, Sparkles, Sun, Tag, TrendingUp,
  Wallet, X,
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import toast, { Toaster } from "react-hot-toast";
import api from "./api/client";
import { categories, type Category, type Transaction } from "./data/categories";

type Page = "dashboard" | "transactions";
type ExpenseForm = { merchant: string; category: Category; date: string; amount: string };
type ApiExpense = { id: number; merchant: string; category: string; expense_date: string; amount: number | string; payment_method: string };
type ApiAnalytics = {
  month: string;
  monthly_totals: { month: string; total: number | string }[];
  category_totals: { category: string; total: number | string }[];
  current_month_total: number | string;
  monthly_income: number | string;
  current_balance: number | string;
  savings_rate: number | string | null;
  transaction_count: number;
};
type ApiBudget = { id: number; category: string; monthly_limit: number | string };
type ApiExpensePage = { items: ApiExpense[]; total: number };
type FinancialSettings = { monthly_income: number | string; current_balance: number | string };
type MonthlyDatum = { month: string; expenses: number };
type CategoryDatum = { name: string; value: number; color: string };
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const PAGE_SIZE = 6;
const displayDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const categoryColors: Record<Category, string> = {
  "Food & Drink": "#5b8d78",
  Shopping: "#e5aa78",
  Transport: "#8299b8",
  Bills: "#9b8bb8",
  Entertainment: "#ce8e8d",
  Health: "#94a9a0",
  Other: "#a6b0a8",
};
const budgetColorClasses: Record<Category, string> = {
  "Food & Drink": "sage",
  Shopping: "amber",
  Transport: "blue",
  Bills: "violet",
  Entertainment: "blue",
  Health: "sage",
  Other: "violet",
};
const mapExpense = (item: ApiExpense): Transaction => {
  const category = categories.includes(item.category as Category) ? item.category as Category : "Other";
  const colors: Record<Category, string> = {
    "Food & Drink": "mint", Shopping: "peach", Transport: "sky", Bills: "lilac",
    Entertainment: "rose", Health: "lilac", Other: "ink",
  };
  return {
    id: item.id,
    merchant: item.merchant,
    category,
    date: item.expense_date,
    amount: Number(item.amount),
    payment: item.payment_method,
    initials: item.merchant.slice(0, 1).toUpperCase(),
    color: colors[category],
  };
};
const apiMessage = (error: unknown, fallback: string) => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { error?: { message?: string } } } }).response;
    return response?.data?.error?.message ?? fallback;
  }
  return fallback;
};

function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(localStorage.getItem("spendwise_access_token")));
  const [accountEmail, setAccountEmail] = useState(() => localStorage.getItem("spendwise_user_email") ?? "");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pageTransactions, setPageTransactions] = useState<Transaction[]>([]);
  const [pageTotal, setPageTotal] = useState(0);
  const [transactionRefresh, setTransactionRefresh] = useState(0);
  const [summary, setSummary] = useState<ApiAnalytics | null>(null);
  const [monthlyData, setMonthlyData] = useState<MonthlyDatum[]>([]);
  const [categoryData, setCategoryData] = useState<CategoryDatum[]>([]);
  const [budgetRows, setBudgetRows] = useState<ApiBudget[]>([]);
  const [showBudgetManager, setShowBudgetManager] = useState(false);
  const [budgetEditing, setBudgetEditing] = useState<ApiBudget | null>(null);
  const [budgetForm, setBudgetForm] = useState({ category: "Food & Drink" as Category, monthly_limit: "" });
  const [showFinancialSettings, setShowFinancialSettings] = useState(false);
  const [financialForm, setFinancialForm] = useState({ monthly_income: "", current_balance: "" });
  const [darkMode, setDarkMode] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [period, setPeriod] = useState("Last 6 months");
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>({
    merchant: "", category: "Food & Drink", date: new Date().toISOString().slice(0, 10), amount: "",
  });

  useEffect(() => {
    const expired = () => {
      localStorage.removeItem("spendwise_access_token");
      localStorage.removeItem("spendwise_user_email");
      setAccountEmail("");
      setTransactions([]);
      setPageTransactions([]);
      setPageTotal(0);
      setSummary(null);
      setBudgetRows([]);
      setIsAuthenticated(false);
      toast.error("Your session expired. Please sign in again.");
    };
    window.addEventListener("spendwise:session-expired", expired);
    return () => window.removeEventListener("spendwise:session-expired", expired);
  }, []);

  const refreshAnalytics = async () => {
    try {
      const { data } = await api.get<ApiAnalytics>("/analytics/summary");
      setSummary(data);
      setMonthlyData(data.monthly_totals.map((item) => ({
        month: new Date(`${item.month}-01T12:00:00`).toLocaleDateString("en-US", { month: "short" }),
        expenses: Number(item.total),
      })));
      setCategoryData(data.category_totals.map((item) => ({
        name: item.category,
        value: Number(item.total),
        color: categoryColors[categories.includes(item.category as Category) ? item.category as Category : "Other"],
      })));
    } catch (error) {
      toast.error(apiMessage(error, "Could not load analytics"));
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    api.get<ApiExpense[]>("/expenses", { params: { limit: 4 } })
      .then(({ data }) => setTransactions(data.map(mapExpense)))
      .catch((error: unknown) => toast.error(apiMessage(error, "Could not load your transactions")));
    void refreshAnalytics();
    api.get<ApiBudget[]>("/budgets")
      .then(({ data }) => setBudgetRows(data))
      .catch((error: unknown) => toast.error(apiMessage(error, "Could not load budgets")));
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || page !== "transactions") return;
    const controller = new AbortController();
    setLoading(true);
    api.get<ApiExpensePage>("/expenses/page", {
      params: {
        skip: (currentPage - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
        search: search || undefined,
        category: categoryFilter === "All categories" ? undefined : categoryFilter,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      },
      signal: controller.signal,
    })
      .then(({ data }) => {
        setPageTransactions(data.items.map(mapExpense));
        setPageTotal(data.total);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) toast.error(apiMessage(error, "Could not load transactions"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [isAuthenticated, page, currentPage, search, categoryFilter, startDate, endDate, transactionRefresh]);

  useEffect(() => {
    if (summary) {
      setFinancialForm({
        monthly_income: String(summary.monthly_income),
        current_balance: String(summary.current_balance),
      });
    }
  }, [summary]);

  const pageCount = Math.max(1, Math.ceil(pageTotal / PAGE_SIZE));

  useEffect(() => setCurrentPage(1), [search, categoryFilter, startDate, endDate]);
  useEffect(() => {
    if (currentPage > pageCount) setCurrentPage(pageCount);
  }, [currentPage, pageCount]);

  const openNewExpense = () => {
    setEditing(null);
    setExpenseForm({ merchant: "", category: "Food & Drink", date: new Date().toISOString().slice(0, 10), amount: "" });
    setShowExpenseModal(true);
  };
  const openEditExpense = (item: Transaction) => {
    setEditing(item);
    setExpenseForm({ merchant: item.merchant, category: item.category, date: item.date, amount: String(item.amount) });
    setShowExpenseModal(true);
  };
  const saveExpense = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(expenseForm.amount);
    if (!expenseForm.merchant.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a merchant and an amount greater than zero.");
      return;
    }
    const merchant = expenseForm.merchant.trim();
    const payload = {
      merchant,
      category: expenseForm.category,
      expense_date: expenseForm.date,
      amount: expenseForm.amount,
      ...(editing ? { payment_method: editing.payment } : {}),
    };
    try {
      const { data } = editing
        ? await api.patch<ApiExpense>(`/expenses/${editing.id}`, payload)
        : await api.post<ApiExpense>("/expenses", payload);
      const nextItem = mapExpense(data);
      setTransactions((current) => editing
        ? current.map((item) => item.id === editing.id ? nextItem : item)
        : [nextItem, ...current]);
      setTransactionRefresh((current) => current + 1);
      if (!editing) setCurrentPage(1);
      void refreshAnalytics();
      setShowExpenseModal(false);
      toast.success(editing ? "Transaction updated" : "Expense added");
    } catch (error) {
      toast.error(apiMessage(error, "Could not save this expense"));
    }
  };
  const deleteExpense = async (item: Transaction) => {
    try {
      await api.delete(`/expenses/${item.id}`);
      setTransactions((current) => current.filter((entry) => entry.id !== item.id));
      setTransactionRefresh((current) => current + 1);
      void refreshAnalytics();
      toast.success(`${item.merchant} removed`);
    } catch (error) {
      toast.error(apiMessage(error, "Could not delete this expense"));
    }
  };
  const saveBudget = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const monthlyLimit = Number(budgetForm.monthly_limit);
    if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
      toast.error("Enter a budget amount greater than zero.");
      return;
    }
    try {
      const { data } = budgetEditing
        ? await api.patch<ApiBudget>(`/budgets/${budgetEditing.id}`, {
            category: budgetForm.category,
            monthly_limit: budgetForm.monthly_limit,
          })
        : await api.post<ApiBudget>("/budgets", {
            category: budgetForm.category,
            monthly_limit: budgetForm.monthly_limit,
          });
      setBudgetRows((current) => {
        const next = budgetEditing
          ? current.map((item) => item.id === data.id ? data : item)
          : [...current, data];
        return next.sort((left, right) => left.category.localeCompare(right.category));
      });
      setBudgetEditing(null);
      setBudgetForm({ category: "Food & Drink", monthly_limit: "" });
      toast.success(budgetEditing ? "Budget updated" : "Budget created");
    } catch (error) {
      toast.error(apiMessage(error, "Could not save this budget"));
    }
  };
  const deleteBudget = async (budget: ApiBudget) => {
    if (!window.confirm(`Delete the ${budget.category} budget?`)) return;
    try {
      await api.delete(`/budgets/${budget.id}`);
      setBudgetRows((current) => current.filter((item) => item.id !== budget.id));
      toast.success(`${budget.category} budget removed`);
    } catch (error) {
      toast.error(apiMessage(error, "Could not delete this budget"));
    }
  };
  const editBudget = (budget: ApiBudget) => {
    setBudgetEditing(budget);
    setBudgetForm({ category: budget.category as Category, monthly_limit: String(budget.monthly_limit) });
  };
  const saveFinancialSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const monthlyIncome = Number(financialForm.monthly_income);
    const currentBalance = Number(financialForm.current_balance);
    if (!Number.isFinite(monthlyIncome) || monthlyIncome < 0 || !Number.isFinite(currentBalance)) {
      toast.error("Enter valid income and balance amounts.");
      return;
    }
    try {
      await api.patch<FinancialSettings>("/profile/financials", {
        monthly_income: financialForm.monthly_income,
        current_balance: financialForm.current_balance,
      });
      await refreshAnalytics();
      setShowFinancialSettings(false);
      toast.success("Financial details updated");
    } catch (error) {
      toast.error(apiMessage(error, "Could not update your financial details"));
    }
  };
  const openFinancialSettings = async () => {
    try {
      const { data } = await api.get<FinancialSettings>("/profile/financials");
      setFinancialForm({
        monthly_income: String(data.monthly_income),
        current_balance: String(data.current_balance),
      });
      setShowFinancialSettings(true);
    } catch (error) {
      toast.error(apiMessage(error, "Could not load your financial details"));
    }
  };
  const exportCsv = async () => {
    try {
      const filters = {
        search: search || undefined,
        category: categoryFilter === "All categories" ? undefined : categoryFilter,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      };
      const { data: firstPage } = await api.get<ApiExpensePage>("/expenses/page", {
        params: { ...filters, skip: 0, limit: 100 },
      });
      const exported = [...firstPage.items];
      for (let skip = 100; skip < firstPage.total; skip += 100) {
        const { data } = await api.get<ApiExpensePage>("/expenses/page", {
          params: { ...filters, skip, limit: 100 },
        });
        exported.push(...data.items);
      }
      const rows = [
        ["Merchant", "Category", "Date", "Amount", "Payment method"],
        ...exported.map((item) => [
          item.merchant,
          item.category,
          item.expense_date,
          Number(item.amount).toFixed(2),
          item.payment_method,
        ]),
      ];
      const csv = rows.map((row) => row.map((field) => {
        const value = String(field);
        const safeValue = /^[=+\-@]/.test(value) ? `'${value}` : value;
        return `"${safeValue.replace(/"/g, '""')}"`;
      }).join(",")).join("\r\n");
      const link = document.createElement("a");
      const objectUrl = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
      link.href = objectUrl;
      link.download = "spendwise-transactions.csv";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
      toast.success("Your CSV is ready");
    } catch (error) {
      toast.error(apiMessage(error, "Could not export transactions"));
    }
  };
  const signIn = async (event: FormEvent<HTMLFormElement>, signup: boolean) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
      const { data } = await api.post<{ access_token: string; user: { email: string } }>(signup ? "/auth/signup" : "/auth/login", {
        email: fields.get("email"),
        password: fields.get("password"),
      });
      localStorage.setItem("spendwise_access_token", data.access_token);
      localStorage.setItem("spendwise_user_email", data.user.email);
      setAccountEmail(data.user.email);
      setIsAuthenticated(true);
      toast.success(signup ? "Your account is ready" : "Welcome back");
    } catch (error) {
      toast.error(apiMessage(error, "Could not sign in. Check your connection and try again."));
    }
  };
  const signOut = () => {
    api.post("/auth/logout").catch(() => toast.error("Could not revoke the refresh token. Sign out again when online."));
    localStorage.removeItem("spendwise_access_token");
    localStorage.removeItem("spendwise_user_email");
    setAccountEmail("");
    setTransactions([]);
    setPageTransactions([]);
    setPageTotal(0);
    setSummary(null);
    setMonthlyData([]);
    setCategoryData([]);
    setBudgetRows([]);
    setIsAuthenticated(false);
  };
  const accountLabel = accountEmail.split("@")[0] || "My account";
  const accountInitials = accountLabel
    .split(/[._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
  const changePage = (nextPage: Page) => {
    setPage(nextPage);
    setMobileMenu(false);
    if (nextPage === "transactions") {
      setLoading(true);
      window.setTimeout(() => setLoading(false), 450);
    }
  };

  if (!isAuthenticated) return <AuthScreen onSubmit={signIn} />;

  return (
    <div className={`app-shell${darkMode ? " dark" : ""}`}>
      <Toaster position="top-right" toastOptions={{ duration: 3000, style: { borderRadius: "12px", fontSize: "13px" } }} />
      {mobileMenu && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileMenu(false)} />}
      <aside className={`sidebar${mobileMenu ? " sidebar-open" : ""}`}>
        <a className="brand" href="#" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark"><Wallet size={19} strokeWidth={2.2} /></span>
          <span>spendwise<span className="brand-period">.</span></span>
        </a>
        <div className="workspace-switch">
          <div className="workspace-avatar">{accountInitials}</div>
          <div className="workspace-copy"><strong>{accountLabel}</strong><span>Personal account</span></div>
          <ChevronDown size={15} className="muted-icon" />
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          <button className={page === "dashboard" ? "nav-item active" : "nav-item"} onClick={() => changePage("dashboard")}><LayoutDashboard size={17} />Overview</button>
            <button className={page === "transactions" ? "nav-item active" : "nav-item"} onClick={() => changePage("transactions")}><CreditCard size={17} />Transactions<span className="nav-count">{summary?.transaction_count ?? 0}</span></button>
          <button className="nav-item" onClick={() => { setShowBudgetManager(true); setBudgetEditing(null); setBudgetForm({ category: "Food & Drink", monthly_limit: "" }); }}><Tag size={17} />Budgets</button>
          <button className="nav-item" onClick={() => toast("Reports are coming soon")}><BarChart3 size={17} />Reports</button>
        </nav>
        <div className="nav-label tools-label">PREFERENCES</div>
        <nav className="primary-nav" aria-label="Preferences">
          <button className="nav-item" onClick={openFinancialSettings}><Settings size={17} />Settings</button>
          <button className="nav-item" onClick={() => toast("Help center is coming soon")}><CircleHelp size={17} />Help & support</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <span className="upgrade-icon"><Sparkles size={16} /></span>
            <strong>Make your money work harder.</strong>
            <span>Get the full picture with SpendWise Plus.</span>
            <button onClick={() => toast("More features, coming soon")}>Explore Plus <ArrowUpRight size={13} /></button>
          </div>
          <button className="profile-button" onClick={signOut}>
            <div className="profile-avatar">{accountInitials}</div>
            <div className="profile-copy"><strong>{accountLabel}</strong><span>{accountEmail}</span></div>
            <LogOut size={16} className="muted-icon" />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label="Open menu"><Menu size={19} /></button>
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{page === "dashboard" ? "Overview" : "Transactions"}</strong></div>
          <div className="topbar-actions">
            <button className="icon-button" onClick={openFinancialSettings} aria-label="Edit financial details" title="Financial details"><Settings size={17} /></button>
            <button className="icon-button theme-toggle" onClick={() => setDarkMode((value) => !value)} aria-label="Toggle color theme">{darkMode ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => toast("You’re all caught up")}><Bell size={18} /><i /></button>
            <div className="topbar-divider" />
            <button className="topbar-user" onClick={() => toast(`Signed in as ${accountEmail}`)}><div className="profile-avatar small">{accountInitials}</div><ChevronDown size={14} /></button>
          </div>
        </header>

        {page === "dashboard" ? (
          <Dashboard
            transactions={transactions}
            summary={summary}
            monthlyData={monthlyData}
            categoryData={categoryData}
            budgets={budgetRows}
            period={period}
            setPeriod={setPeriod}
            onNavigate={changePage}
            onManageBudgets={() => { setShowBudgetManager(true); setBudgetEditing(null); setBudgetForm({ category: "Food & Drink", monthly_limit: "" }); }}
            onAdd={openNewExpense}
            onEdit={openEditExpense}
            onDelete={deleteExpense}
          />
        ) : (
          <TransactionsPage
            transactions={pageTransactions}
            total={pageTotal}
            page={currentPage}
            pageCount={pageCount}
            search={search}
            setSearch={setSearch}
            category={categoryFilter}
            setCategory={setCategoryFilter}
            startDate={startDate}
            setStartDate={setStartDate}
            endDate={endDate}
            setEndDate={setEndDate}
            loading={loading}
            onAdd={openNewExpense}
            onExport={exportCsv}
            onEdit={openEditExpense}
            onDelete={deleteExpense}
            onPage={setCurrentPage}
          />
        )}
      </main>
      {showExpenseModal && (
        <ExpenseModal
          form={expenseForm}
          setForm={setExpenseForm}
          editing={Boolean(editing)}
          onClose={() => setShowExpenseModal(false)}
          onSubmit={saveExpense}
        />
      )}
      {showBudgetManager && (
        <BudgetManagerModal
          budgets={budgetRows}
          form={budgetForm}
          setForm={setBudgetForm}
          editing={budgetEditing}
          onEdit={editBudget}
          onDelete={deleteBudget}
          onCancelEdit={() => { setBudgetEditing(null); setBudgetForm({ category: "Food & Drink", monthly_limit: "" }); }}
          onClose={() => { setShowBudgetManager(false); setBudgetEditing(null); }}
          onSubmit={saveBudget}
        />
      )}
      {showFinancialSettings && (
        <FinancialSettingsModal
          form={financialForm}
          setForm={setFinancialForm}
          onClose={() => setShowFinancialSettings(false)}
          onSubmit={saveFinancialSettings}
        />
      )}
    </div>
  );
}

function AuthScreen({ onSubmit }: { onSubmit: (event: FormEvent<HTMLFormElement>, signup: boolean) => void }) {
  const [isSignup, setIsSignup] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  return (
    <div className="auth-page">
      <Toaster position="top-right" toastOptions={{ duration: 3000, style: { borderRadius: "12px", fontSize: "13px" } }} />
      <div className="auth-left">
        <a className="brand auth-brand" href="#" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark"><Wallet size={19} strokeWidth={2.2} /></span>
          <span>spendwise<span className="brand-period">.</span></span>
        </a>
        <div className="auth-content">
          <span className="eyebrow"><span className="eyebrow-dot" /> YOUR MONEY, IN FOCUS</span>
          <h1>A little clarity<br />goes a <em>long way.</em></h1>
          <p>Feel good about where your money goes. Make smarter moves, one small step at a time.</p>
          <div className="auth-proof">
            <div className="proof-avatars"><span>J</span><span>M</span><span>A</span><span>+</span></div>
            <div><strong>12,000+ people</strong><span>finding their financial flow</span></div>
          </div>
        </div>
        <div className="auth-footer"><span>© 2025 SpendWise, Inc.</span><span>Made for peace of mind <span className="heart">♥</span></span></div>
      </div>
      <div className="auth-right">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><span className="brand-mark"><Wallet size={19} /></span> spendwise<span className="brand-period">.</span></div>
          <div className="auth-heading"><span className="form-kicker">{isSignup ? "A FRESH START" : "WELCOME BACK"}</span><h2>{isSignup ? "Create your account" : "Good to see you."}</h2><p>{isSignup ? "Start making sense of your money today." : "Let’s pick up where you left off."}</p></div>
          <form onSubmit={(event) => onSubmit(event, isSignup)} className="auth-form">
            <label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
            <label>Password<div className="password-field"><input name="password" type={showPassword ? "text" : "password"} placeholder="At least 8 characters" minLength={8} autoComplete={isSignup ? "new-password" : "current-password"} required /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></div></label>
            {!isSignup && <button type="button" className="forgot-link" onClick={() => toast("Password reset is available once your account is connected.")}>Forgot password?</button>}
            <button className="button button-dark auth-submit" type="submit">{isSignup ? "Create account" : "Sign in"} <ArrowUpRight size={16} /></button>
          </form>
          <div className="auth-switch">{isSignup ? "Already have an account?" : "New to SpendWise?"}<button onClick={() => setIsSignup(!isSignup)}>{isSignup ? "Sign in" : "Create an account"}</button></div>
          <div className="secure-note"><ShieldCheck size={15} /> Your data is encrypted and always yours.</div>
          <div className="demo-hint">Demo login · demo@example.com / SpendWiseDemo!</div>
        </div>
      </div>
    </div>
  );
}

function Dashboard({
  transactions, summary, monthlyData, categoryData, budgets, period, setPeriod, onNavigate, onManageBudgets, onAdd, onEdit, onDelete,
}: {
  transactions: Transaction[];
  summary: ApiAnalytics | null;
  monthlyData: MonthlyDatum[];
  categoryData: CategoryDatum[];
  budgets: ApiBudget[];
  period: string;
  setPeriod: (period: string) => void;
  onNavigate: (page: Page) => void;
  onManageBudgets: () => void;
  onAdd: () => void;
  onEdit: (item: Transaction) => void;
  onDelete: (item: Transaction) => void;
}) {
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const monthExpenses = Number(summary?.current_month_total ?? 0);
  const monthlyIncome = Number(summary?.monthly_income ?? 0);
  const savingsRate = summary?.savings_rate === null || summary?.savings_rate === undefined
    ? null
    : Number(summary.savings_rate);
  const spendRatio = monthlyIncome > 0 ? Math.min(monthExpenses / monthlyIncome, 1) : 0;
  const displayedMonthlyData = period === "Last 6 months" ? monthlyData.slice(-6) : monthlyData;
  const displayedBudgets = budgets.map((budget) => ({
    ...budget,
    name: budget.category,
    color: budgetColorClasses[budget.category as Category] ?? budgetColorClasses.Other,
    limit: Number(budget.monthly_limit),
    spent: Number(summary?.category_totals.find((item) => item.category === budget.category)?.total ?? 0),
  }));
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase();
  return (
    <div className="page-content dashboard-page">
      <div className="page-heading-row">
        <div><div className="date-kicker"><CalendarDays size={14} /> {today}</div><h1>Your money, <em>at a glance.</em></h1><p className="page-subtitle">A little check-in goes a long way.</p></div>
        <button className="button button-dark add-button" onClick={onAdd}><Plus size={17} /> Add expense</button>
      </div>

      <section className="stats-grid" aria-label="Financial summary">
        <article className="stat-card balance-card">
          <div className="stat-top"><span className="stat-label">TOTAL BALANCE</span><span className="stat-icon mint-icon"><Wallet size={17} /></span></div>
          <div className="stat-value">{summary ? currency.format(Number(summary.current_balance)) : "—"}</div>
          <div className="stat-foot"><span>Current account balance</span></div>
          <div className="balance-sparkline"><svg viewBox="0 0 170 36" preserveAspectRatio="none" aria-hidden="true"><path d="M0 29 C14 25 15 31 28 22 S43 24 54 18 S69 25 82 14 S99 20 109 10 S122 18 135 8 S151 12 170 2" /></svg></div>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span className="stat-label">INCOME THIS MONTH</span><span className="stat-icon blue-icon"><ArrowDownLeft size={17} /></span></div>
          <div className="stat-value">{summary ? currency.format(monthlyIncome) : "—"}</div>
          <div className="stat-foot"><span>Configured monthly income</span></div>
          <div className="stat-progress"><span className="income-fill" style={{ width: monthlyIncome > 0 ? "100%" : "0%" }} /></div>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span className="stat-label">SPENT THIS MONTH</span><span className="stat-icon peach-icon"><ArrowUpRight size={17} /></span></div>
          <div className="stat-value">{summary ? currency.format(monthExpenses) : "—"}</div>
          <div className="stat-foot"><span>Current calendar month</span></div>
          <div className="stat-progress"><span className="spend-fill" style={{ width: `${spendRatio * 100}%` }} /></div>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span className="stat-label">SAVINGS RATE</span><span className="stat-icon lilac-icon"><TrendingUp size={17} /></span></div>
          <div className="stat-value">{savingsRate === null ? "—" : `${savingsRate.toFixed(1)}%`}</div>
          <div className="stat-foot"><span>{monthlyIncome > 0 ? "Income less expenses" : "Set monthly income in settings"}</span></div>
          <div className="stat-progress"><span className="saving-fill" style={{ width: `${Math.min(Math.max(savingsRate ?? 0, 0), 100)}%` }} /></div>
        </article>
      </section>

      <section className="charts-grid">
        <article className="panel spending-panel">
          <div className="panel-heading"><div><h2>Spending over time</h2><p>Expense totals, month by month</p></div><div className="period-select-wrap"><select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Chart period"><option>Last 6 months</option><option>Last 12 months</option></select><ChevronDown size={13} /></div></div>
          <div className="chart-legend"><span><i className="legend-dot expense-dot" />Expenses</span></div>
          <div className="bar-chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={displayedMonthlyData} barGap={7} barCategoryGap="28%" margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "var(--text-muted)", fontSize: 11 }} dy={10} />
            <YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--text-muted)", fontSize: 10 }} tickFormatter={(value: number) => currency.format(value)} />
            <Tooltip formatter={(value) => currency.format(Number(value))} contentStyle={{ borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }} />
            <Bar dataKey="expenses" fill="#5b8d78" radius={[4, 4, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
        </article>
        <article className="panel category-panel">
          <div className="panel-heading"><div><h2>Where it goes</h2><p>This month by category</p></div><button className="more-button" onClick={() => onNavigate("transactions")} aria-label="View all categories"><Ellipsis size={19} /></button></div>
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categoryData} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="92%" paddingAngle={3} stroke="none">{categoryData.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip formatter={(value) => currency.format(Number(value))} contentStyle={{ borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }} /></PieChart></ResponsiveContainer>
            <div className="donut-center"><strong>{currency.format(monthExpenses)}</strong><span>total spend</span></div>
          </div>
          {categoryData.length > 0
            ? <div className="category-legend">{categoryData.map((item) => <div key={item.name}><span><i style={{ backgroundColor: item.color }} />{item.name}</span><strong>{currency.format(item.value)}</strong></div>)}</div>
            : <div className="empty-chart-note">Add an expense to see this month’s categories.</div>}
        </article>
      </section>

      <section className="bottom-grid">
        <article className="panel budgets-panel">
          <div className="panel-heading"><div><h2>Your budgets</h2><p>Little limits, big peace of mind</p></div><button className="text-link" onClick={onManageBudgets}>Manage budgets <ArrowUpRight size={13} /></button></div>
          {displayedBudgets.length === 0 && <div className="empty-budget-note">No budgets yet. Add one to keep spending on track.</div>}
          <div className="budget-list">{displayedBudgets.map((budget) => {
            const percent = budget.limit > 0 ? Math.round((budget.spent / budget.limit) * 100) : 0;
            return <div className="budget-row" key={budget.name}>
              <div className="budget-info"><span className={`budget-category-dot ${budget.color}`} /><strong>{budget.name}</strong><span className={`budget-percent${percent >= 80 ? " warning-text" : ""}`}>{percent}%</span><span className="budget-amount">{currency.format(budget.spent)} <small>of {currency.format(budget.limit)}</small></span></div>
              <div className="budget-track"><span className={`${budget.color}${percent >= 80 ? " over-warning" : ""}`} style={{ width: `${Math.min(percent, 100)}%` }} /></div>
              {percent >= 80 && <div className="budget-warning"><span>!</span>{percent >= 100 ? "You’re over this month’s budget" : "You’re getting close to your monthly limit"}</div>}
            </div>;
          })}</div>
        </article>
        <article className="panel recent-panel">
          <div className="panel-heading"><div><h2>Recent transactions</h2><p>Your latest money moves</p></div><button className="text-link" onClick={() => onNavigate("transactions")}>See all <ArrowUpRight size={13} /></button></div>
          <div className="recent-list">{transactions.slice(0, 4).map((item) => <div className="recent-item" key={item.id}>
            <MerchantAvatar item={item} />
            <div className="recent-details"><strong>{item.merchant}</strong><span>{item.category} · {displayDate(item.date)}</span></div>
            <strong className="recent-amount">−{currency.format(item.amount)}</strong>
            <button className="row-menu-trigger" onClick={() => setMenuFor(menuFor === item.id ? null : item.id)} aria-label={`Options for ${item.merchant}`}><Ellipsis size={17} /></button>
            {menuFor === item.id && <div className="row-menu"><button onClick={() => { onEdit(item); setMenuFor(null); }}>Edit</button><button className="danger-action" onClick={() => { onDelete(item); setMenuFor(null); }}>Delete</button></div>}
          </div>)}</div>
        </article>
      </section>
      <div className="dashboard-footnote"><Sparkles size={13} /> You’re doing great — every mindful choice adds up.</div>
    </div>
  );
}

function TransactionsPage({
  transactions, total, page, pageCount, search, setSearch, category, setCategory, startDate, setStartDate, endDate, setEndDate, loading, onAdd, onExport, onEdit, onDelete, onPage,
}: {
  transactions: Transaction[];
  total: number;
  page: number;
  pageCount: number;
  search: string;
  setSearch: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  startDate: string;
  setStartDate: (value: string) => void;
  endDate: string;
  setEndDate: (value: string) => void;
  loading: boolean;
  onAdd: () => void;
  onExport: () => void;
  onEdit: (item: Transaction) => void;
  onDelete: (item: Transaction) => void;
  onPage: (page: number) => void;
}) {
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  return (
    <div className="page-content transactions-page">
      <div className="page-heading-row transaction-title-row"><div><div className="date-kicker"><CreditCard size={14} /> YOUR MONEY MOVES</div><h1>All <em>transactions.</em></h1><p className="page-subtitle">Every little thing, all in one place.</p></div><button className="button button-dark add-button" onClick={onAdd}><Plus size={17} /> Add expense</button></div>
      <div className="transaction-overview">
        <div className="transaction-overview-icon"><CreditCard size={18} /></div><div><span>TRANSACTIONS</span><strong>{total} <small>matching filters</small></strong></div>
        <div className="overview-divider" /><div className="transaction-overview-icon pale"><ArrowUpRight size={18} /></div><div><span>TOTAL SPENT</span><strong>{currency.format(transactions.reduce((sum, item) => sum + item.amount, 0))} <small>on this page</small></strong></div>
        <div className="overview-spacer" /><div className="transaction-overview-tip"><Sparkles size={15} /><span>Every detail helps you see the bigger picture.</span></div>
      </div>
      <section className="panel transaction-table-panel">
        <div className="table-heading"><div><h2>All transactions <span className="table-count">{total}</span></h2><p>Keep an eye on the little things.</p></div><div className="table-actions"><button className={`button button-outline filter-button${filtersOpen ? " selected" : ""}`} onClick={() => setFiltersOpen(!filtersOpen)}><Filter size={15} /> Filters {(category !== "All categories" || startDate || endDate) && <i className="filter-active-dot" />}</button><button className="button button-outline export-button" onClick={onExport}><Download size={15} /> Export CSV</button></div></div>
        <div className="table-toolbar">
          <div className="search-field"><Search size={16} /><input placeholder="Search transactions..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
          <div className="category-select"><select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category"><option>All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></div>
          <span className="toolbar-result">{total} results</span>
        </div>
        {filtersOpen && <div className="date-filter-row"><label>From<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><span>to</span><label>To<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>{(startDate || endDate || category !== "All categories") && <button onClick={() => { setStartDate(""); setEndDate(""); setCategory("All categories"); }}>Clear filters</button>}</div>}
        <div className="transaction-table-wrap">
          <table className="transaction-table"><thead><tr><th>TRANSACTION</th><th>CATEGORY</th><th>DATE</th><th>PAYMENT METHOD</th><th className="amount-heading">AMOUNT</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{loading ? Array.from({ length: 5 }, (_, index) => <tr key={`skeleton-${index}`} className="skeleton-row"><td><span className="skeleton merchant-skeleton" /></td><td><span className="skeleton category-skeleton" /></td><td><span className="skeleton date-skeleton" /></td><td><span className="skeleton payment-skeleton" /></td><td><span className="skeleton amount-skeleton" /></td><td /></tr>) : transactions.map((item) => <tr key={item.id}>
              <td><div className="merchant-cell"><MerchantAvatar item={item} /><span>{item.merchant}</span></div></td>
              <td><span className="category-pill">{item.category}</span></td><td className="table-date">{displayDate(item.date)}</td><td className="payment-cell"><span className="payment-dot" />{item.payment}</td><td className="amount-cell">−{currency.format(item.amount)}</td>
              <td className="table-row-action"><button className="row-menu-trigger" aria-label={`Options for ${item.merchant}`} onClick={() => setMenuFor(menuFor === item.id ? null : item.id)}><Ellipsis size={18} /></button>{menuFor === item.id && <div className="row-menu"><button onClick={() => { onEdit(item); setMenuFor(null); }}>Edit transaction</button><button className="danger-action" onClick={() => { onDelete(item); setMenuFor(null); }}>Delete transaction</button></div>}</td>
            </tr>)}
            {!loading && transactions.length === 0 && <tr><td colSpan={6}><div className="empty-state"><Search size={21} /><strong>No transactions found</strong><span>Try changing your search or filters.</span></div></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>Showing <strong>{total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)}</strong> of <strong>{total}</strong> transactions</span><div className="pagination"><button aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={15} /></button>{Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => <button key={number} className={page === number ? "current-page" : ""} onClick={() => onPage(number)}>{number}</button>)}<button aria-label="Next page" disabled={page >= pageCount} onClick={() => onPage(page + 1)}><ChevronRight size={15} /></button></div></div>
      </section>
      <div className="transactions-footnote"><ShieldCheck size={14} /> Your financial details are private and secure.</div>
    </div>
  );
}

function MerchantAvatar({ item }: { item: Transaction }) {
  return <span className={`merchant-avatar ${item.color}`}>{item.initials}</span>;
}

function ExpenseModal({
  form, setForm, editing, onClose, onSubmit,
}: {
  form: ExpenseForm;
  setForm: (form: ExpenseForm) => void;
  editing: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="expense-modal" role="dialog" aria-modal="true" aria-labelledby="expense-modal-title">
        <div className="modal-heading"><div><span className="form-kicker">{editing ? "MAKE A CHANGE" : "A LITTLE MONEY MOVE"}</span><h2 id="expense-modal-title">{editing ? "Edit expense" : "Add an expense"}</h2><p>{editing ? "Update the details below." : "Small details make a clearer picture."}</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <form className="expense-form" onSubmit={onSubmit}>
          <label>Merchant or description<input autoFocus placeholder="e.g. Neighborhood market" value={form.merchant} onChange={(event) => setForm({ ...form, merchant: event.target.value })} required /></label>
          <div className="form-split"><label>Amount<div className="amount-input"><span>₹</span><input type="number" step="0.01" min="0.01" placeholder="0.00" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required /></div></label><label>Date<input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required /></label></div>
          <label>Category<div className="modal-select"><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as Category })}>{categories.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={15} /></div></label>
          <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-dark"><Check size={15} />{editing ? "Save changes" : "Add expense"}</button></div>
        </form>
      </section>
    </div>
  );
}

function BudgetManagerModal({
  budgets, form, setForm, editing, onEdit, onDelete, onCancelEdit, onClose, onSubmit,
}: {
  budgets: ApiBudget[];
  form: { category: Category; monthly_limit: string };
  setForm: (form: { category: Category; monthly_limit: string }) => void;
  editing: ApiBudget | null;
  onEdit: (budget: ApiBudget) => void;
  onDelete: (budget: ApiBudget) => void;
  onCancelEdit: () => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="expense-modal budget-manager-modal" role="dialog" aria-modal="true" aria-labelledby="budget-modal-title">
        <div className="modal-heading">
          <div><span className="form-kicker">SPENDING PLAN</span><h2 id="budget-modal-title">Manage budgets</h2><p>Set category limits and keep an eye on progress.</p></div>
          <button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {budgets.length > 0
          ? <div className="budget-manager-list">{budgets.map((budget) => (
            <div className="budget-manager-row" key={budget.id}>
              <span><strong>{budget.category}</strong><small>{currency.format(Number(budget.monthly_limit))} per month</small></span>
              <div><button onClick={() => onEdit(budget)}>Edit</button><button className="danger-action" onClick={() => onDelete(budget)}>Delete</button></div>
            </div>
          ))}</div>
          : <div className="empty-budget-note modal-empty">No budgets yet. Add a category limit below.</div>}
        <form className="expense-form budget-form" onSubmit={onSubmit}>
          <div className="budget-form-title">{editing ? `Editing ${editing.category}` : "Add a budget"}</div>
          <label>Category<div className="modal-select"><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as Category })}>{categories.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={15} /></div></label>
          <label>Monthly limit<div className="amount-input"><span>₹</span><input type="number" step="0.01" min="0.01" placeholder="0.00" value={form.monthly_limit} onChange={(event) => setForm({ ...form, monthly_limit: event.target.value })} required /></div></label>
          <div className="modal-actions">{editing && <button type="button" className="button button-outline" onClick={onCancelEdit}>Cancel edit</button>}<button type="submit" className="button button-dark"><Check size={15} />{editing ? "Save changes" : "Add budget"}</button></div>
        </form>
      </section>
    </div>
  );
}

function FinancialSettingsModal({
  form, setForm, onClose, onSubmit,
}: {
  form: { monthly_income: string; current_balance: string };
  setForm: (form: { monthly_income: string; current_balance: string }) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="expense-modal" role="dialog" aria-modal="true" aria-labelledby="financial-settings-title">
        <div className="modal-heading">
          <div><span className="form-kicker">YOUR FINANCIAL SNAPSHOT</span><h2 id="financial-settings-title">Financial details</h2><p>These values power your balance and savings insights.</p></div>
          <button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form className="expense-form" onSubmit={onSubmit}>
          <label>Monthly income<div className="amount-input"><span>₹</span><input type="number" step="0.01" min="0" value={form.monthly_income} onChange={(event) => setForm({ ...form, monthly_income: event.target.value })} required /></div><small className="field-hint">Your recurring monthly take-home income.</small></label>
          <label>Current account balance<div className="amount-input"><span>₹</span><input type="number" step="0.01" value={form.current_balance} onChange={(event) => setForm({ ...form, current_balance: event.target.value })} required /></div><small className="field-hint">Update this manually to reflect your accounts.</small></label>
          <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-dark"><Check size={15} />Save details</button></div>
        </form>
      </section>
    </div>
  );
}

export default App;
