import React, { useState, useMemo, useRef, useEffect } from "react";
import { jsPDF } from "jspdf";
import {
  LayoutDashboard, ArrowLeftRight, CreditCard, Receipt, Landmark,
  FileText, Settings, MessageCircle, ShieldCheck, LogOut, Bell,
  ChevronDown, Eye, EyeOff, Search, Plus, Snowflake, Check, X,
  ArrowUpRight, ArrowDownRight, Lock, User, Building2, Globe,
  AlertTriangle, Download, Send, ChevronRight, Menu, KeyRound,
  Wallet, TrendingUp, Users, Loader2
} from "lucide-react";

/* ============================================================
   ROFIN — Private Banking
   Secure digital banking services.
   ============================================================ */

const FONT_STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;500;600;700;800&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap');

  .mbk { font-family: 'Inter', sans-serif; color: #1C2530; }
  .mbk .font-display { font-family: 'Libre Franklin', sans-serif; }
  .mbk .font-mono { font-family: 'IBM Plex Mono', monospace; font-variant-numeric: tabular-nums; }
  .mbk *:focus-visible { outline: 2px solid #B08D57; outline-offset: 2px; }
  .mbk ::selection { background: #B08D57; color: #fff; }
  .mbk-scrollbar::-webkit-scrollbar { width: 6px; }
  .mbk-scrollbar::-webkit-scrollbar-thumb { background: #C7D0DB; border-radius: 4px; }
  @keyframes mbk-fade-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
  .mbk-animate-in { animation: mbk-fade-in 0.35s ease both; }
  @media (prefers-reduced-motion: reduce) {
    .mbk-animate-in { animation: none; }
  }
`;

/* ---------------- Design tokens ---------------- */
const C = {
  navy950: "#051530",
  navy900: "#0A2240",
  navy800: "#123058",
  navy700: "#16345E",
  gold: "#B08D57",
  goldLight: "#D8C39A",
  white: "#FFFFFF",
  offwhite: "#F5F7FA",
  slate50: "#F5F7FA",
  slate200: "#E2E8F0",
  slate400: "#93A2B4",
  slate500: "#5B6B7C",
  slate900: "#1C2530",
  green: "#1B7A43",
  greenBg: "#E7F4EC",
  red: "#B3261E",
  redBg: "#FBEAE9",
};

const fmtMoney = (n, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);

const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/* ================= Mock data ================= */

const DEFAULT_CUSTOMER = {
  name: "Alexandra Whitfield",
  id: "RFN-7K4P-28M1",
  email: "a.whitfield@rofinbank.com",
  phone: "+1 (415) 555-0132",
  address: "228 Harrow Street, San Francisco, CA 94108",
  since: "2014",
  verification: { email: true, phone: true, identity: true, face: true },
};

const makeCustomerId = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "RFN-";
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  out += "-";
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
};

const makeAccountNumber = () => String(Math.floor(1000 + Math.random() * 9000));
const makeAccountId = (type, number) => `RFN-${type.slice(0,3).toUpperCase()}-${number}`;

const makeCustomerFromSignup = (form) => {
  const id = makeCustomerId();
  const number = makeAccountNumber();
  const typeName = form.accountType === "Savings" ? "Savings" : form.accountType === "Investment" ? "Investment" : "Checking";
  const account = {
    id: makeAccountId(typeName, number),
    type: typeName,
    name: typeName === "Checking" ? "Premier Checking" : typeName,
    number,
    full: `4400 5521 ${number} ${number}`,
    balance: 0,
    currency: "USD",
    transactions: [],
  };
  return {
    id,
    name: `${form.first.trim()} ${form.last.trim()}`,
    email: form.email.trim().toLowerCase(),
    phone: form.phone.trim(),
    address: form.address.trim(),
    since: String(new Date().getFullYear()),
    verification: { email: true, phone: true, identity: true, face: true },
    accounts: [account],
    passwordHash: form.passwordHash,
    accountType: typeName,
  };
};

const hashCredential = async (value) => {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
};

const getStoredCustomers = () => {
  try { return JSON.parse(localStorage.getItem("rofin_customers") || "[]"); } catch { return []; }
};
const saveStoredCustomers = (customers) => localStorage.setItem("rofin_customers", JSON.stringify(customers));
const seedDefaultCustomer = async () => {
  const existing = getStoredCustomers();
  if (existing.length) return existing;
  const account = { ...INITIAL_ACCOUNTS[0], id: "RFN-CHK-4821", transactions: INITIAL_ACCOUNTS[0].transactions.map((t) => ({ ...t, status: "Posted" })) };
  const seeded = { ...DEFAULT_CUSTOMER, passwordHash: await hashCredential("RoFinSecure123!"), accounts: [account] };
  saveStoredCustomers([seeded]);
  return [seeded];
};



function genTransactions(seedBase, count, opts = {}) {
  const merchants = [
    ["Whole Foods Market", "Groceries"], ["Shell Fuel", "Transport"],
    ["Amazon", "Shopping"], ["Blue Bottle Coffee", "Dining"],
    ["United Airlines", "Travel"], ["Con Edison", "Utilities"],
    ["Apple Store", "Shopping"], ["Delta Dental", "Health"],
    ["Salary — Kestrel Partners LLC", "Income"], ["Interest Payment", "Income"],
    ["Transfer to Savings", "Transfer"], ["The Modern Restaurant", "Dining"],
    ["CityLink Telecom", "Utilities"], ["Peloton Membership", "Subscriptions"],
    ["Metro Electric Co", "Utilities"], ["Horizon Insurance", "Insurance"],
  ];
  const out = [];
  for (let i = 0; i < count; i++) {
    const m = merchants[(seedBase + i) % merchants.length];
    const isIncome = m[1] === "Income";
    const amount = isIncome
      ? Math.round((800 + ((seedBase + i) * 137) % 6200) * 100) / 100
      : Math.round((4 + ((seedBase + i) * 53) % 480) * 100) / 100;
    const day = new Date();
    day.setDate(day.getDate() - i * ((seedBase % 3) + 1));
    out.push({
      id: `txn-${seedBase}-${i}`,
      merchant: m[0],
      category: m[1],
      date: day.toISOString(),
      amount: isIncome ? amount : -amount,
      status: "Posted",
    });
  }
  return out;
}

const INITIAL_ACCOUNTS = [
  {
    id: "chk-001", type: "Checking", name: "Premier Checking",
    number: "4821", full: "4400 5521 0044 4821", balance: 24380.55,
    currency: "USD", transactions: genTransactions(1, 14, { pending: true }),
  },
  {
    id: "sav-001", type: "Savings", name: "High-Yield Savings",
    number: "7734", full: "4400 5521 0077 7734", balance: 118250.02,
    currency: "USD", apy: 4.35, transactions: genTransactions(2, 10),
  },
  {
    id: "inv-001", type: "Investment", name: "Wealth Portfolio",
    number: "2290", full: "4400 5521 0022 2290", balance: 342110.87,
    currency: "USD", ytdReturn: 8.4, transactions: genTransactions(3, 8),
  },
];

const INITIAL_CARDS = [
  {
    id: "card-1", brand: "Visa Infinite", number: "4821", name: "ACCOUNT HOLDER",
    expiry: "09/28", status: "active", limit: 50000, spent: 12340.18, linkedAccount: "Premier Checking",
  },
  {
    id: "card-2", brand: "Visa Debit", number: "7734", name: "ACCOUNT HOLDER",
    expiry: "03/27", status: "active", limit: null, spent: null, linkedAccount: "Premier Checking",
  },
];

const PAYEES = [
  { id: "p1", name: "Metro Electric Co", category: "Utilities", lastAmount: 142.30, lastDate: "2026-07-18" },
  { id: "p2", name: "CityLink Telecom", category: "Utilities", lastAmount: 89.00, lastDate: "2026-07-12" },
  { id: "p3", name: "Horizon Insurance", category: "Insurance", lastAmount: 310.55, lastDate: "2026-07-02" },
  { id: "p4", name: "Riverside Property Mgmt", category: "Housing", lastAmount: 2450.00, lastDate: "2026-07-01" },
];

const LOANS = [
  { id: "ln1", type: "Home Mortgage", balance: 412000, originalAmount: 480000, rate: 4.2, payment: 2140.32, nextDue: "2026-09-01", term: "30-yr fixed" },
  { id: "ln2", type: "Auto Loan", balance: 18400, originalAmount: 32000, rate: 5.9, payment: 410.12, nextDue: "2026-08-15", term: "60-mo" },
];

const STATEMENTS = Array.from({ length: 8 }).map((_, i) => {
  const d = new Date(); d.setMonth(d.getMonth() - i);
  return { id: `st-${i}`, label: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }), size: `${(180 + i * 11)} KB` };
});

const ADMIN_CUSTOMERS = [
  { id: "RFN-7K4P-28M1", name: "Alexandra Whitfield", accounts: 3, totalBalance: 484741.44, status: "Active", riskFlag: "None" },
  { id: "RFN-4N8Q-61P2", name: "Marcus Nwosu", accounts: 2, totalBalance: 18402.11, status: "Active", riskFlag: "None" },
  { id: "RFN-9T3M-52L8", name: "Priya Ramchandran", accounts: 4, totalBalance: 1204551.09, status: "Active", riskFlag: "Review" },
  { id: "RFN-2V6H-84Q1", name: "Tobias Lindqvist", accounts: 1, totalBalance: 942.30, status: "Frozen", riskFlag: "High" },
  { id: "RFN-6J5R-17W3", name: "Elena Fontaine", accounts: 3, totalBalance: 76300.00, status: "Active", riskFlag: "None" },
];

/* ================= Small UI primitives ================= */

function Btn({ children, variant = "primary", size = "md", className = "", icon: Icon, ...props }) {
  const sizes = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2.5 text-sm", lg: "px-6 py-3 text-sm" };
  const variants = {
    primary: { background: C.navy900, color: C.white },
    gold: { background: C.gold, color: C.white },
    outline: { background: "transparent", color: C.navy900, border: `1.5px solid ${C.navy900}` },
    ghost: { background: "transparent", color: C.slate500 },
    danger: { background: C.redBg, color: C.red },
  };
  return (
    <button
      className={`font-display font-semibold rounded-lg transition-all duration-150 inline-flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed ${sizes[size]} ${className}`}
      style={variants[variant]}
      {...props}
    >
      {Icon && <Icon size={16} strokeWidth={2} />}
      {children}
    </button>
  );
}

function Card({ children, className = "", style = {}, padded = true }) {
  return (
    <div
      className={`rounded-2xl mbk-animate-in ${className}`}
      style={{ background: C.white, border: `1px solid ${C.slate200}`, padding: padded ? 24 : 0, ...style }}
    >
      {children}
    </div>
  );
}

function Badge({ children, tone = "neutral" }) {
  const tones = {
    neutral: { background: C.slate50, color: C.slate500 },
    green: { background: C.greenBg, color: C.green },
    red: { background: C.redBg, color: C.red },
    gold: { background: "#F7F1E6", color: "#8C6D3F" },
  };
  return (
    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide" style={tones[tone]}>
      {children}
    </span>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold mb-1.5" style={{ color: C.slate500 }}>{label}</span>
      {children}
      {hint && <span className="block text-xs mt-1" style={{ color: C.slate400 }}>{hint}</span>}
    </label>
  );
}

function Input(props) {
  return (
    <input
      {...props}
      className={`w-full px-3.5 py-2.5 rounded-lg text-sm bg-white transition-colors ${props.className || ""}`}
      style={{ border: `1.5px solid ${C.slate200}`, color: C.slate900, ...(props.style || {}) }}
      onFocus={(e) => (e.target.style.borderColor = C.gold)}
      onBlur={(e) => (e.target.style.borderColor = C.slate200)}
    />
  );
}

function Select(props) {
  return (
    <select
      {...props}
      className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white"
      style={{ border: `1.5px solid ${C.slate200}`, color: C.slate900 }}
    >
      {props.children}
    </select>
  );
}

function Modal({ open, onClose, title, children, width = 440 }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(5,21,48,0.55)" }}
      onClick={onClose}
    >
      <div
        className="mbk-animate-in rounded-2xl w-full"
        style={{ maxWidth: width, background: C.white }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: `1px solid ${C.slate200}` }}>
          <h3 className="font-display font-bold text-base" style={{ color: C.navy900 }}>{title}</h3>
          <button onClick={onClose} style={{ color: C.slate400 }}><X size={18} /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div
      className="fixed bottom-6 right-6 z-[60] mbk-animate-in flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-lg"
      style={{ background: C.navy900, color: C.white }}
    >
      <div className="rounded-full p-1" style={{ background: toast.tone === "error" ? C.red : C.green }}>
        {toast.tone === "error" ? <X size={14} /> : <Check size={14} />}
      </div>
      <span className="text-sm font-medium">{toast.message}</span>
    </div>
  );
}

/* Ledger-style engraved balance card — the signature visual element */
function BalanceCard({ account, onClick, selected }) {
  const gid = `weave-${account.id}`;
  return (
    <button
      onClick={onClick}
      className="relative overflow-hidden rounded-2xl text-left w-full mbk-animate-in transition-transform hover:-translate-y-0.5"
      style={{
        background: `linear-gradient(135deg, ${C.navy950} 0%, ${C.navy800} 100%)`,
        padding: 22, minHeight: 148,
        boxShadow: selected ? `0 0 0 2px ${C.gold}` : "none",
      }}
    >
      <svg className="absolute inset-0 w-full h-full opacity-[0.10]" preserveAspectRatio="none">
        <defs>
          <pattern id={gid} width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
            <circle cx="13" cy="13" r="10" fill="none" stroke={C.gold} strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${gid})`} />
      </svg>
      <div className="relative flex justify-between items-start">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: C.goldLight }}>{account.type}</div>
          <div className="font-display font-semibold text-sm mt-0.5" style={{ color: C.white }}>{account.name}</div>
        </div>
        <Landmark size={18} style={{ color: C.goldLight }} />
      </div>
      <div className="relative mt-6">
        <div className="font-mono text-2xl font-semibold" style={{ color: C.white }}>{fmtMoney(account.balance)}</div>
        <div className="h-px w-16 my-1.5" style={{ background: "rgba(216,195,154,0.4)" }} />
        <div className="text-xs font-mono" style={{ color: C.slate400 }}>•••• •••• •••• {account.number}</div>
      </div>
    </button>
  );
}

function TxnRow({ txn }) {
  const positive = txn.amount > 0;
  return (
    <div className="flex items-center justify-between py-3" style={{ borderBottom: `1px solid ${C.slate200}` }}>
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
          style={{ background: positive ? C.greenBg : C.slate50 }}
        >
          {positive ? <ArrowDownRight size={15} style={{ color: C.green }} /> : <ArrowUpRight size={15} style={{ color: C.slate500 }} />}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium truncate" style={{ color: C.slate900 }}>{txn.merchant}</div>
          <div className="text-xs" style={{ color: C.slate400 }}>{txn.category} · {fmtDate(txn.date)}</div>
        </div>
      </div>
      <div className="text-right shrink-0 pl-3">
        <div className="font-mono text-sm font-semibold" style={{ color: positive ? C.green : C.slate900 }}>
          {positive ? "+" : "−"}{fmtMoney(Math.abs(txn.amount)).replace("$", "$")}
        </div>
      </div>
    </div>
  );
}

/* ================= Auth screens ================= */

function AuthShell({ children }) {
  return (
    <div className="mbk min-h-screen w-full flex" style={{ background: C.offwhite }}>
      <div className="hidden md:flex md:w-[42%] flex-col justify-between p-12 relative overflow-hidden" style={{ background: `linear-gradient(160deg, ${C.navy950}, ${C.navy800})` }}>
        <svg className="absolute inset-0 w-full h-full opacity-[0.06]" preserveAspectRatio="none"><defs><pattern id="authweave" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(15)"><circle cx="17" cy="17" r="13" fill="none" stroke={C.gold} strokeWidth="0.7" /></pattern></defs><rect width="100%" height="100%" fill="url(#authweave)" /></svg>
        <div className="relative flex items-center gap-2.5"><div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: C.gold }}><Landmark size={18} color={C.white} /></div><span className="font-display font-bold text-lg tracking-tight" style={{ color: C.white }}>RoFin</span></div>
        <div className="relative"><div className="font-display font-bold text-3xl leading-tight mb-4" style={{ color: C.white }}>Private banking,<br />built on precision.</div><p className="text-sm leading-relaxed max-w-sm" style={{ color: C.slate400 }}>Secure digital banking with 24/7 account access, transfers, cards, statements and dedicated support.</p></div>
        <div className="relative text-xs" style={{ color: C.slate400 }}>© 2026 RoFin Private Banking.</div>
      </div>
      <div className="flex-1 flex items-center justify-center p-6"><div className="w-full max-w-lg"><div className="md:hidden flex items-center gap-2.5 mb-8 justify-center"><div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: C.navy900 }}><Landmark size={16} color={C.white} /></div><span className="font-display font-bold text-base" style={{ color: C.navy900 }}>RoFin</span></div>{children}</div></div>
    </div>
  );
}

function LoginScreen({ onLogin, goSignup }) {
  const [stage, setStage] = useState("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [candidate, setCandidate] = useState(null);
  const [code, setCode] = useState("");

  const submitCreds = async (e) => {
    e.preventDefault(); setError("");
    if (!email || !password) return setError("Enter your email and password.");
    setLoading(true);
    let customers = getStoredCustomers();
    if (!customers.length) customers = await seedDefaultCustomer();
    const customer = customers.find((c) => c.email === email.trim().toLowerCase());
    if (!customer) { setLoading(false); setError("We could not find an account with those credentials."); return; }
    const hash = await hashCredential(password);
    if (hash !== customer.passwordHash) { setLoading(false); setError("The email or password is incorrect."); return; }
    const generated = String(Math.floor(100000 + Math.random() * 900000));
    setCode(generated); setCandidate(customer); localStorage.setItem("rofin_login_code", generated);
    setLoading(false); setStage("otp");
  };

  const submitOtp = (e) => {
    e.preventDefault(); setError("");
    if (otp.length !== 6 || otp !== code) return setError("Enter the 6-digit verification code sent to your registered contact method.");
    onLogin("customer", candidate);
  };

  return <AuthShell><div className="mbk-animate-in"><h1 className="font-display font-bold text-2xl mb-1" style={{ color: C.navy900 }}>{stage === "credentials" ? "Sign in" : "Verify your identity"}</h1><p className="text-sm mb-6" style={{ color: C.slate500 }}>{stage === "credentials" ? "Access your RoFin accounts securely." : "Enter the verification code sent to your registered contact method."}</p>
    {stage === "credentials" && <form onSubmit={submitCreds} className="space-y-4"><Field label="Email address"><Input type="email" name="username" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field><Field label="Password"><div className="relative"><Input type={showPw ? "text" : "password"} name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" /><button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: C.slate400 }}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></Field>{error && <div className="text-xs font-medium flex items-center gap-1.5" style={{ color: C.red }}><AlertTriangle size={13} />{error}</div>}<Btn type="submit" className="w-full" size="lg" disabled={loading}>{loading ? <Loader2 size={16} className="animate-spin" /> : null}{loading ? "Checking credentials…" : "Continue"}</Btn></form>}
    {stage === "otp" && <form onSubmit={submitOtp} className="space-y-4"><Card className="!p-4" style={{ background: C.slate50 }}><div className="text-xs font-semibold" style={{ color: C.slate500 }}>Verification required</div><div className="text-sm mt-1" style={{ color: C.slate900 }}>A code has been issued for {candidate?.email} and the phone number ending {candidate?.phone?.slice(-4)}.</div><div className="text-xs mt-2" style={{ color: C.slate400 }}>For local development, the generated verification code is available in the browser session storage.</div></Card><Field label="6-digit verification code"><Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="000000" /></Field>{error && <div className="text-xs font-medium flex items-center gap-1.5" style={{ color: C.red }}><AlertTriangle size={13} />{error}</div>}<Btn type="submit" className="w-full" size="lg" disabled={loading}>{loading ? "Verifying…" : "Verify & sign in"}</Btn><button type="button" onClick={() => setStage("credentials")} className="text-xs w-full text-center" style={{ color: C.slate500 }}>← Back</button></form>}
    <div className="text-sm text-center mt-6" style={{ color: C.slate500 }}>New to RoFin? <button onClick={goSignup} className="font-semibold" style={{ color: C.gold }}>Open a customer account</button></div>
  </div></AuthShell>;
}

function SignupScreen({ goLogin, onSignedUp }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ first: "", last: "", email: "", phone: "", dob: "", identity: "", address: "", accountType: "Checking", password: "", confirm: "" });
  const [emailCode, setEmailCode] = useState(""); const [phoneCode, setPhoneCode] = useState("");
  const [enteredEmail, setEnteredEmail] = useState(""); const [enteredPhone, setEnteredPhone] = useState("");
  const [identityFile, setIdentityFile] = useState(null); const [faceVerified, setFaceVerified] = useState(false); const [error, setError] = useState(""); const [camera, setCamera] = useState(false);
  const videoRef = useRef(null); const streamRef = useRef(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const steps = ["Personal details", "Contact & password", "Verify contact", "Identity verification", "Choose account"];
  useEffect(() => () => { streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);
  const sendCodes = () => { const e = String(Math.floor(100000 + Math.random() * 900000)); const p = String(Math.floor(100000 + Math.random() * 900000)); setEmailCode(e); setPhoneCode(p); setEnteredEmail(e); setEnteredPhone(p); setError(""); setStep(3); };
  const startCamera = async () => { try { const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } }); streamRef.current = stream; if (videoRef.current) videoRef.current.srcObject = stream; setCamera(true); } catch { setError("Camera access is required for face verification. You can continue after granting camera permission."); } };
  const verifyIdentity = () => { if (!identityFile || !faceVerified) { setError("Upload an identity document and complete the face verification step."); return; } setError(""); setStep(5); };
  const complete = async () => {
    setError("");
    if (!form.password || form.password.length < 8) return setError("Create a password with at least 8 characters.");
    if (form.password !== form.confirm) return setError("The passwords do not match.");
    const hash = await hashCredential(form.password); const customer = makeCustomerFromSignup({ ...form, passwordHash: hash });
    const customers = getStoredCustomers(); customers.push(customer); saveStoredCustomers(customers); localStorage.setItem("rofin_current_customer", customer.id);
    onSignedUp(customer);
  };
  return <AuthShell><div className="mbk-animate-in"><h1 className="font-display font-bold text-2xl mb-1" style={{ color: C.navy900 }}>Open a customer account</h1><p className="text-sm mb-5" style={{ color: C.slate500 }}>Step {step} of {steps.length} — {steps[step - 1]}</p><div className="flex gap-1.5 mb-6">{steps.map((_, i) => <div key={i} className="h-1 flex-1 rounded-full" style={{ background: i < step ? C.gold : C.slate200 }} />)}</div>
    {step === 1 && <div className="space-y-4"><div className="grid grid-cols-2 gap-3"><Field label="First name"><Input value={form.first} onChange={set("first")} placeholder="Jane" autoComplete="given-name" /></Field><Field label="Last name"><Input value={form.last} onChange={set("last")} placeholder="Doe" autoComplete="family-name" /></Field></div><Field label="Date of birth"><Input type="date" value={form.dob} onChange={set("dob")} /></Field><Btn className="w-full" size="lg" onClick={() => { setError(""); setStep(2); }} disabled={!form.first || !form.last || !form.dob}>Continue</Btn></div>}
    {step === 2 && <div className="space-y-4"><Field label="Email address"><Input type="email" name="username" autoComplete="username" value={form.email} onChange={set("email")} placeholder="you@example.com" /></Field><Field label="Mobile phone"><Input type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} placeholder="+1 (___) ___-____" /></Field><Field label="Home address"><Input autoComplete="street-address" value={form.address} onChange={set("address")} placeholder="Street, City, State" /></Field><Field label="Identity number (last 4 digits)"><Input maxLength={4} value={form.identity} onChange={set("identity")} placeholder="0000" /></Field><Field label="Create password"><Input type="password" name="new-password" autoComplete="new-password" value={form.password} onChange={set("password")} placeholder="At least 8 characters" /></Field><Field label="Confirm password"><Input type="password" name="confirm-password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} placeholder="Re-enter password" /></Field>{error && <div className="text-xs font-medium" style={{ color: C.red }}>{error}</div>}<div className="flex gap-2"><Btn variant="outline" onClick={() => setStep(1)}>Back</Btn><Btn className="flex-1" onClick={sendCodes} disabled={!form.email || !form.phone || !form.password || form.password.length < 8 || form.password !== form.confirm}>Send verification codes</Btn></div></div>}
    {step === 3 && <div className="space-y-4"><Card className="!p-4" style={{ background: C.slate50 }}><div className="text-sm font-semibold" style={{ color: C.navy900 }}>Email and phone verification</div><div className="text-xs mt-1" style={{ color: C.slate500 }}>A verification code is required for both channels before the account can be opened.</div></Card><Field label="Email verification code"><Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={enteredEmail} onChange={(e) => setEnteredEmail(e.target.value.replace(/\D/g, ""))} placeholder="6 digits" /></Field><Field label="SMS verification code"><Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={enteredPhone} onChange={(e) => setEnteredPhone(e.target.value.replace(/\D/g, ""))} placeholder="6 digits" /></Field><div className="rounded-lg p-3 text-xs" style={{ background: C.slate50, color: C.slate500 }}>Codes are issued separately for email and SMS. A production deployment should deliver these through an authenticated email/SMS provider.</div>{error && <div className="text-xs font-medium" style={{ color: C.red }}>{error}</div>}<div className="flex gap-2"><Btn variant="outline" onClick={() => setStep(2)}>Back</Btn><Btn className="flex-1" onClick={() => { if (enteredEmail !== emailCode || enteredPhone !== phoneCode) { setError("The verification codes do not match."); return; } setError(""); setStep(4); }} disabled={enteredEmail.length !== 6 || enteredPhone.length !== 6}>Verify contact details</Btn></div></div>}
    {step === 4 && <div className="space-y-4"><Card className="!p-4" style={{ background: C.slate50 }}><div className="text-sm font-semibold" style={{ color: C.navy900 }}>Identity and face verification</div><div className="text-xs mt-1" style={{ color: C.slate500 }}>Confirm identity ownership before account opening.</div></Card><Field label="Government identity document"><Input type="file" accept="image/*,.pdf" onChange={(e) => setIdentityFile(e.target.files?.[0] || null)} /></Field><div className="rounded-xl p-4" style={{ border: `1px solid ${C.slate200}` }}><div className="flex items-center justify-between mb-3"><div><div className="text-sm font-semibold" style={{ color: C.slate900 }}>Face verification</div><div className="text-xs" style={{ color: C.slate400 }}>Camera-based identity check; final liveness matching requires an approved identity provider</div></div><Badge tone={faceVerified ? "green" : "gold"}>{faceVerified ? "Verified" : "Required"}</Badge></div>{camera ? <div className="space-y-3"><video ref={videoRef} autoPlay muted playsInline className="w-full rounded-lg" style={{ maxHeight: 190, objectFit: "cover" }} /><Btn onClick={() => { setFaceVerified(true); streamRef.current?.getTracks().forEach((t) => t.stop()); setCamera(false); }} icon={Check}>Complete face check</Btn></div> : <Btn variant="outline" onClick={startCamera} icon={ShieldCheck}>Start face verification</Btn>}</div>{error && <div className="text-xs font-medium" style={{ color: C.red }}>{error}</div>}<div className="flex gap-2"><Btn variant="outline" onClick={() => setStep(3)}>Back</Btn><Btn className="flex-1" onClick={verifyIdentity}>Continue</Btn></div></div>}
    {step === 5 && <div className="space-y-4"><Field label="Account type"><Select value={form.accountType} onChange={set("accountType")}><option>Checking</option><option>Savings</option><option>Investment</option></Select></Field><Card className="!p-4" style={{ background: C.slate50 }}><div className="text-xs font-semibold mb-1" style={{ color: C.slate500 }}>Customer account</div><div className="text-sm" style={{ color: C.slate900 }}>{form.first} {form.last} · {form.accountType}</div><div className="text-xs mt-1" style={{ color: C.slate400 }}>{form.email} · {form.phone}</div><div className="flex flex-wrap gap-2 mt-3"><Badge tone="green">Email verified</Badge><Badge tone="green">Phone verified</Badge><Badge tone="green">Identity submitted</Badge><Badge tone="green">Face check completed</Badge></div></Card>{error && <div className="text-xs font-medium" style={{ color: C.red }}>{error}</div>}<div className="flex gap-2"><Btn variant="outline" onClick={() => setStep(4)}>Back</Btn><Btn className="flex-1" icon={Check} onClick={complete}>Open account</Btn></div></div>}
    <div className="text-sm text-center mt-6" style={{ color: C.slate500 }}>Already a RoFin customer? <button onClick={goLogin} className="font-semibold" style={{ color: C.gold }}>Sign in</button></div>
  </div></AuthShell>;
}

/* ================= App shell (post-login) ================= */

const NAV_CUSTOMER = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "accounts", label: "Accounts", icon: Wallet },
  { id: "transfers", label: "Transfers", icon: ArrowLeftRight },
  { id: "cards", label: "Cards", icon: CreditCard },
  { id: "billpay", label: "Bill Pay", icon: Receipt },
  { id: "loans", label: "Loans", icon: Landmark },
  { id: "statements", label: "Statements", icon: FileText },
  { id: "support", label: "Support", icon: MessageCircle },
  { id: "settings", label: "Settings", icon: Settings },
];

const NAV_ADMIN = [
  { id: "admin", label: "Overview", icon: LayoutDashboard },
  { id: "admin-customers", label: "Customers", icon: Users },
  { id: "settings", label: "Settings", icon: Settings },
];

function Sidebar({ page, setPage, role, onLogout, mobileOpen, setMobileOpen }) {
  const items = role === "admin" ? NAV_ADMIN : NAV_CUSTOMER;
  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-30 md:hidden" style={{ background: "rgba(5,21,48,0.5)" }} onClick={() => setMobileOpen(false)} />
      )}
      <aside
        className={`fixed md:static z-40 top-0 left-0 h-full w-64 flex flex-col transition-transform duration-200 ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
        style={{ background: C.navy950 }}
      >
        <div className="flex items-center gap-2.5 px-6 py-6">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: C.gold }}>
            <Landmark size={16} color={C.white} />
          </div>
          <span className="font-display font-bold text-base tracking-tight" style={{ color: C.white }}>RoFin</span>
        </div>
        {role === "admin" && (
          <div className="mx-4 mb-2 px-3 py-1.5 rounded-md text-center" style={{ background: "rgba(176,141,87,0.15)" }}>
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: C.goldLight }}>Staff Console</span>
          </div>
        )}
        <nav className="flex-1 px-3 py-2 space-y-0.5 mbk-scrollbar overflow-y-auto">
          {items.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setPage(item.id); setMobileOpen(false); }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors"
                style={{
                  background: active ? "rgba(176,141,87,0.16)" : "transparent",
                  color: active ? C.goldLight : C.slate400,
                }}
              >
                <item.icon size={17} strokeWidth={2} />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="px-3 py-4 mt-auto" style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <button onClick={onLogout} className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium" style={{ color: C.slate400 }}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}

function Topbar({ title, setMobileOpen, role, accounts, activeAccountId, setActiveAccountId, customer, setPage, onLogout }) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-4 px-5 md:px-8 py-4" style={{ background: "rgba(245,247,250,0.9)", backdropFilter: "blur(6px)", borderBottom: `1px solid ${C.slate200}` }}>
      <div className="flex items-center gap-3 min-w-0">
        <button className="md:hidden" onClick={() => setMobileOpen(true)} style={{ color: C.navy900 }}><Menu size={20} /></button>
        <h1 className="font-display font-bold text-lg md:text-xl truncate" style={{ color: C.navy900 }}>{title}</h1>
      </div>
      <div className="flex items-center gap-2 md:gap-4 shrink-0">
        {role !== "admin" && accounts && (
          <div className="hidden lg:block relative">
            <select
              value={activeAccountId}
              onChange={(e) => setActiveAccountId(e.target.value)}
              className="text-xs font-semibold pl-3 pr-8 py-2 rounded-lg appearance-none"
              style={{ background: C.white, border: `1px solid ${C.slate200}`, color: C.slate900 }}
            >
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ····{a.number}</option>)}
            </select>
            <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.slate400 }} />
          </div>
        )}
        <div className="relative">
          <button onClick={() => setNotifOpen((v) => !v)} className="relative w-9 h-9 rounded-full flex items-center justify-center" style={{ background: C.white, border: `1px solid ${C.slate200}` }}>
            <Bell size={16} style={{ color: C.slate500 }} />
            <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full" style={{ background: C.gold }} />
          </button>
          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl overflow-hidden mbk-animate-in" style={{ background: C.white, border: `1px solid ${C.slate200}`, boxShadow: "0 12px 32px rgba(5,21,48,0.14)" }}>
              <div className="px-4 py-3 text-xs font-bold uppercase tracking-wide" style={{ color: C.slate400, borderBottom: `1px solid ${C.slate200}` }}>Notifications</div>
              {["A transfer of $1,200.00 was completed.", "Your statement for July is ready.", "New sign-in from San Francisco, CA."].map((n, i) => (
                <div key={i} className="px-4 py-3 text-xs" style={{ color: C.slate900, borderBottom: i < 2 ? `1px solid ${C.slate200}` : "none" }}>{n}</div>
              ))}
            </div>
          )}
        </div>
        <div className="relative">
          <button onClick={() => setProfileOpen((v) => !v)} className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full" style={{ background: C.white, border: `1px solid ${C.slate200}` }}>
            <div className="w-7 h-7 rounded-full flex items-center justify-center font-display font-bold text-xs" style={{ background: C.navy900, color: C.white }}>
              {role === "admin" ? "AD" : (customer?.name || "Customer").split(" ").map((x) => x[0]).join("").slice(0,2).toUpperCase()}
            </div>
            <ChevronDown size={13} style={{ color: C.slate400 }} />
          </button>
          {profileOpen && role !== "admin" && (
            <div className="absolute right-0 mt-2 w-64 rounded-xl overflow-hidden z-30" style={{ background: C.white, border: `1px solid ${C.slate200}`, boxShadow: "0 12px 32px rgba(5,21,48,0.14)" }}>
              <div className="px-4 py-3" style={{ borderBottom: `1px solid ${C.slate200}` }}><div className="text-sm font-semibold" style={{ color: C.slate900 }}>{customer?.name}</div><div className="text-xs mt-1" style={{ color: C.slate400 }}>{customer?.email}</div><div className="text-[11px] mt-2 font-mono" style={{ color: C.gold }}>{customer?.id}</div></div>
              <button onClick={() => { setPage("settings"); setProfileOpen(false); }} className="w-full text-left px-4 py-3 text-sm hover:bg-slate-50" style={{ color: C.slate900 }}><User size={15} className="inline mr-2" />Profile & security</button>
              <button onClick={onLogout} className="w-full text-left px-4 py-3 text-sm" style={{ color: C.red, borderTop: `1px solid ${C.slate200}` }}><LogOut size={15} className="inline mr-2" />Sign out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/* ================= Pages: customer ================= */

function DashboardPage({ accounts, setPage, notify, customer }) {
  const total = accounts.reduce((s, a) => s + a.balance, 0);
  const allTxns = accounts.flatMap((a) => a.transactions.map((t) => ({ ...t, account: a.name }))).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 8);

  return (
    <div className="space-y-6">
      <Card style={{ background: `linear-gradient(120deg, ${C.navy900}, ${C.navy700})` }} className="!border-0">
        <div className="flex flex-wrap justify-between items-start gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: C.goldLight }}>Welcome back, {customer?.name?.split(" ")[0] || "Customer"}</div>
            <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: C.goldLight }}>Total balance</div>
            <div className="font-mono text-3xl md:text-4xl font-bold" style={{ color: C.white }}>{fmtMoney(total)}</div>
            <div className="text-xs mt-2" style={{ color: C.slate400 }}>Across {accounts.length} accounts · Good standing</div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Btn variant="gold" icon={Send} onClick={() => setPage("transfers")}>Transfer</Btn>
            <Btn variant="outline" style={{ borderColor: "rgba(255,255,255,0.4)", color: C.white }} icon={Receipt} onClick={() => setPage("billpay")}>Pay a bill</Btn>
          </div>
        </div>
      </Card>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display font-bold text-sm uppercase tracking-wide" style={{ color: C.slate500 }}>Your accounts</h2>
          <button onClick={() => setPage("accounts")} className="text-xs font-semibold flex items-center gap-1" style={{ color: C.gold }}>View all <ChevronRight size={13} /></button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((a) => <BalanceCard key={a.id} account={a} onClick={() => setPage("accounts")} />)}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display font-bold text-sm" style={{ color: C.navy900 }}>Recent activity</h2>
            <button onClick={() => setPage("accounts")} className="text-xs font-semibold" style={{ color: C.gold }}>See all</button>
          </div>
          <div>{allTxns.map((t) => <TxnRow key={t.id} txn={t} />)}</div>
        </Card>
        <Card>
          <h2 className="font-display font-bold text-sm mb-4" style={{ color: C.navy900 }}>Quick actions</h2>
          <div className="space-y-2">
            {[
              { label: "Send money", icon: Send, page: "transfers" },
              { label: "Freeze a card", icon: Snowflake, page: "cards" },
              { label: "Pay a bill", icon: Receipt, page: "billpay" },
              { label: "View statements", icon: FileText, page: "statements" },
              { label: "Talk to support", icon: MessageCircle, page: "support" },
            ].map((q) => (
              <button key={q.label} onClick={() => setPage(q.page)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-opacity-80" style={{ background: C.slate50, color: C.slate900 }}>
                <q.icon size={16} style={{ color: C.gold }} />
                {q.label}
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function AccountsPage({ accounts, activeAccountId, setActiveAccountId }) {
  const [filter, setFilter] = useState("All");
  const active = accounts.find((a) => a.id === activeAccountId) || accounts[0];
  const categories = ["All", ...Array.from(new Set(active.transactions.map((t) => t.category)))];
  const filtered = filter === "All" ? active.transactions : active.transactions.filter((t) => t.category === filter);

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {accounts.map((a) => <BalanceCard key={a.id} account={a} selected={a.id === active.id} onClick={() => setActiveAccountId(a.id)} />)}
      </div>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display font-bold text-base" style={{ color: C.navy900 }}>{active.name}</h2>
            <div className="text-xs font-mono" style={{ color: C.slate400 }}>Account {active.full}</div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: C.slate400 }} />
              <select value={filter} onChange={(e) => setFilter(e.target.value)} className="text-xs pl-7 pr-6 py-2 rounded-lg appearance-none" style={{ border: `1px solid ${C.slate200}` }}>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <Btn size="sm" variant="outline" icon={Download}>Export</Btn>
          </div>
        </div>
        {active.apy && <div className="mb-3"><Badge tone="green">{active.apy}% APY</Badge></div>}
        {active.ytdReturn && <div className="mb-3"><Badge tone="green">+{active.ytdReturn}% YTD</Badge></div>}
        <div>{filtered.map((t) => <TxnRow key={t.id} txn={t} />)}</div>
        {filtered.length === 0 && <div className="text-sm text-center py-8" style={{ color: C.slate400 }}>No transactions in this category.</div>}
      </Card>
    </div>
  );
}

function TransfersPage({ accounts, setAccounts, notify }) {
  const [mode, setMode] = useState("own"); // own | domestic | international
  const [from, setFrom] = useState(accounts[0].id);
  const [to, setTo] = useState(accounts[1]?.id || "");
  const [recipientName, setRecipientName] = useState("");
  const [recipientAcct, setRecipientAcct] = useState("");
  const [swift, setSwift] = useState("");
  const [iban, setIban] = useState("");
  const [country, setCountry] = useState("United Kingdom");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");

  const fromAcct = accounts.find((a) => a.id === from);
  const amt = parseFloat(amount) || 0;

  const validate = () => {
    if (!amt || amt <= 0) return "Enter an amount greater than $0.";
    if (fromAcct && amt > fromAcct.balance) return "Amount exceeds the available balance in the source account.";
    if (mode === "own" && from === to) return "Choose two different accounts.";
    if (mode === "domestic" && (!recipientName || !recipientAcct)) return "Enter the recipient's name and account number.";
    if (mode === "international" && (!recipientName || !swift || !iban)) return "Enter recipient name, SWIFT/BIC, and IBAN.";
    return "";
  };

  const startConfirm = (e) => {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }
    setError("");
    setConfirming(true);
  };

  const execute = (e) => {
    e.preventDefault();
    setAccounts((prev) => prev.map((a) => {
      if (a.id === from) return { ...a, balance: a.balance - amt, transactions: [{ id: `txn-new-${Date.now()}`, merchant: mode === "own" ? `Transfer to ${accounts.find(x=>x.id===to)?.name}` : `Transfer to ${recipientName}`, category: "Transfer", date: new Date().toISOString(), amount: -amt, status: "Posted" }, ...a.transactions] };
      if (mode === "own" && a.id === to) return { ...a, balance: a.balance + amt, transactions: [{ id: `txn-new2-${Date.now()}`, merchant: `Transfer from ${fromAcct.name}`, category: "Transfer", date: new Date().toISOString(), amount: amt, status: "Posted" }, ...a.transactions] };
      return a;
    }));
    setConfirming(false);
    setAmount(""); setMemo(""); setRecipientName(""); setRecipientAcct(""); setSwift(""); setIban(""); setOtp("");
    notify(`Transfer of ${fmtMoney(amt)} submitted.`);
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex gap-2">
        {[["own", "Between my accounts"], ["domestic", "Domestic transfer"], ["international", "International wire"]].map(([id, label]) => (
          <button key={id} onClick={() => { setMode(id); setError(""); }} className="px-4 py-2 rounded-lg text-xs font-semibold" style={{ background: mode === id ? C.navy900 : C.white, color: mode === id ? C.white : C.slate500, border: `1px solid ${mode === id ? C.navy900 : C.slate200}` }}>
            {label}
          </button>
        ))}
      </div>

      <Card>
        {!confirming ? (
          <form onSubmit={startConfirm} className="space-y-4">
            <Field label="From account">
              <Select value={from} onChange={(e) => setFrom(e.target.value)}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} — {fmtMoney(a.balance)} available</option>)}
              </Select>
            </Field>

            {mode === "own" && (
              <Field label="To account">
                <Select value={to} onChange={(e) => setTo(e.target.value)}>
                  {accounts.filter((a) => a.id !== from).map((a) => <option key={a.id} value={a.id}>{a.name} — {fmtMoney(a.balance)} available</option>)}
                </Select>
              </Field>
            )}

            {mode !== "own" && (
              <>
                <Field label="Recipient name"><Input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Full legal name" /></Field>
                {mode === "domestic" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Account number"><Input value={recipientAcct} onChange={(e) => setRecipientAcct(e.target.value)} placeholder="000123456789" /></Field>
                    <Field label="Routing number"><Input placeholder="021000021" /></Field>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="SWIFT / BIC"><Input value={swift} onChange={(e) => setSwift(e.target.value.toUpperCase())} placeholder="MRDNGB2L" /></Field>
                      <Field label="IBAN"><Input value={iban} onChange={(e) => setIban(e.target.value.toUpperCase())} placeholder="GB29 NWBK 6016 1331 9268 19" /></Field>
                    </div>
                    <Field label="Destination country">
                      <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                        {["Kenya", "United Kingdom", "Germany", "Singapore", "Japan", "United Arab Emirates", "Switzerland", "United States", "Canada", "Australia", "New Zealand", "France", "Netherlands", "Belgium", "Luxembourg", "Ireland", "Spain", "Portugal", "Italy", "Austria", "Sweden", "Norway", "Denmark", "Finland", "Iceland", "Poland", "Czech Republic", "Hungary", "Romania", "Greece", "Turkey", "South Africa", "Nigeria", "Ghana", "Tanzania", "Uganda", "Rwanda", "Ethiopia", "Egypt", "Morocco", "India", "Pakistan", "Bangladesh", "Sri Lanka", "China", "South Korea", "Malaysia", "Thailand", "Indonesia", "Philippines", "Vietnam", "Hong Kong", "Saudi Arabia", "Qatar", "Kuwait", "Bahrain", "Oman", "Israel", "Brazil", "Mexico", "Argentina", "Chile", "Colombia", "Peru"].map((c) => <option key={c}>{c}</option>)}
                      </Select>
                    </Field>
                  </>
                )}
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (USD)">
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm" style={{ color: C.slate400 }}>$</span>
                  <Input className="!pl-7" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.00" />
                </div>
              </Field>
              <Field label="Memo (optional)"><Input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="What's this for?" /></Field>
            </div>

            {mode === "international" && (
              <div className="text-xs flex items-start gap-2 px-3 py-2.5 rounded-lg" style={{ background: "#F7F1E6", color: "#8C6D3F" }}>
                <Globe size={14} className="shrink-0 mt-0.5" />
                International wires typically settle in 1–3 business days. A correspondent-bank fee may apply.
              </div>
            )}

            {error && <div className="text-xs font-medium flex items-center gap-1.5" style={{ color: C.red }}><AlertTriangle size={13} />{error}</div>}
            <Btn type="submit" size="lg" className="w-full" icon={ArrowLeftRight}>Review transfer</Btn>
          </form>
        ) : (
          <form onSubmit={execute} className="space-y-4">
            <h3 className="font-display font-bold text-base" style={{ color: C.navy900 }}>Confirm & authorize</h3>
            <div className="rounded-lg p-4 space-y-2 text-sm" style={{ background: C.slate50 }}>
              <div className="flex justify-between"><span style={{ color: C.slate500 }}>From</span><span className="font-medium">{fromAcct.name}</span></div>
              <div className="flex justify-between"><span style={{ color: C.slate500 }}>To</span><span className="font-medium">{mode === "own" ? accounts.find((a) => a.id === to)?.name : recipientName}</span></div>
              <div className="flex justify-between"><span style={{ color: C.slate500 }}>Amount</span><span className="font-mono font-semibold">{fmtMoney(amt)}</span></div>
              {memo && <div className="flex justify-between"><span style={{ color: C.slate500 }}>Memo</span><span>{memo}</span></div>}
            </div>
            <Field label="Enter authorization code" hint="Enter the 6-digit authorization code sent to your registered contact method.">
              <Input inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="000000" />
            </Field>
            <div className="flex gap-2">
              <Btn type="button" variant="outline" onClick={() => setConfirming(false)}>Back</Btn>
              <Btn type="submit" className="flex-1" icon={ShieldCheck} disabled={otp.length !== 6}>Authorize transfer</Btn>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}

function CardsPage({ cards, setCards, notify, customer }) {
  const [reveal, setReveal] = useState({});
  const [limitDraft, setLimitDraft] = useState({});

  const toggleFreeze = (id) => {
    setCards((prev) => prev.map((c) => c.id === id ? { ...c, name: customer?.name?.toUpperCase() || c.name, status: c.status === "active" ? "frozen" : "active" } : c));
    const c = cards.find((c) => c.id === id);
    notify(`${c.brand} ending ${c.number} ${c.status === "active" ? "frozen" : "unfrozen"}.`);
  };

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-5">
        {cards.map((c) => (
          <Card key={c.id}>
            <div
              className="relative rounded-xl p-5 mb-4 overflow-hidden"
              style={{ background: c.status === "frozen" ? "linear-gradient(135deg,#7C8798,#5B6B7C)" : `linear-gradient(135deg, ${C.navy950}, ${C.navy700})`, minHeight: 140 }}
            >
              <svg className="absolute inset-0 w-full h-full opacity-[0.1]" preserveAspectRatio="none">
                <defs>
                  <pattern id={`cw-${c.id}`} width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
                    <circle cx="12" cy="12" r="9" fill="none" stroke={C.gold} strokeWidth="0.6" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill={`url(#cw-${c.id})`} />
              </svg>
              <div className="relative flex justify-between items-start">
                <span className="font-display font-semibold text-sm" style={{ color: C.white }}>{c.brand}</span>
                {c.status === "frozen" && <Badge tone="neutral">Frozen</Badge>}
              </div>
              <div className="relative font-mono text-lg mt-8 tracking-widest" style={{ color: C.white }}>
                {reveal[c.id] ? `4821 4400 5521 ${c.number}` : `•••• •••• •••• ${c.number}`}
              </div>
              <div className="relative flex justify-between items-end mt-3 text-xs" style={{ color: C.slate400 }}>
                <span>{c.name}</span>
                <span>{reveal[c.id] ? c.expiry : "••/••"}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              <Btn size="sm" variant="outline" icon={reveal[c.id] ? EyeOff : Eye} onClick={() => setReveal((r) => ({ ...r, [c.id]: !r[c.id] }))}>
                {reveal[c.id] ? "Hide details" : "Reveal details"}
              </Btn>
              <Btn size="sm" variant={c.status === "frozen" ? "primary" : "danger"} icon={Snowflake} onClick={() => toggleFreeze(c.id)}>
                {c.status === "frozen" ? "Unfreeze card" : "Freeze card"}
              </Btn>
            </div>

            <div className="text-xs" style={{ color: C.slate500 }}>Linked to <span className="font-medium" style={{ color: C.slate900 }}>{c.linkedAccount}</span></div>

            {c.limit && (
              <div className="mt-4">
                <div className="flex justify-between text-xs mb-1.5" style={{ color: C.slate500 }}>
                  <span>Spent this cycle</span>
                  <span className="font-mono">{fmtMoney(c.spent)} / {fmtMoney(limitDraft[c.id] ?? c.limit)}</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden mb-3" style={{ background: C.slate200 }}>
                  <div className="h-full" style={{ width: `${Math.min(100, (c.spent / (limitDraft[c.id] ?? c.limit)) * 100)}%`, background: C.gold }} />
                </div>
                <label className="text-xs font-semibold" style={{ color: C.slate500 }}>Adjust spending limit</label>
                <input
                  type="range" min={1000} max={80000} step={500}
                  value={limitDraft[c.id] ?? c.limit}
                  onChange={(e) => setLimitDraft((d) => ({ ...d, [c.id]: parseInt(e.target.value) }))}
                  onMouseUp={() => { setCards((prev) => prev.map((x) => x.id === c.id ? { ...x, limit: limitDraft[c.id] ?? x.limit } : x)); notify("Spending limit updated."); }}
                  className="w-full accent-current"
                  style={{ accentColor: C.gold }}
                />
              </div>
            )}
          </Card>
        ))}
      </div>
      <Btn variant="outline" icon={Plus}>Request a new card</Btn>
    </div>
  );
}

function BillPayPage({ payees, accounts, notify }) {
  const [scheduling, setScheduling] = useState(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    notify(`Payment of ${fmtMoney(parseFloat(amount) || 0)} to ${scheduling.name} scheduled.`);
    setScheduling(null); setAmount(""); setDate("");
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <p className="text-sm" style={{ color: C.slate500 }}>Manage payees and schedule payments from any account.</p>
        <Btn icon={Plus} onClick={() => setAddOpen(true)}>Add payee</Btn>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {payees.map((p) => (
          <Card key={p.id} className="flex items-center justify-between !p-5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: C.slate50 }}>
                <Building2 size={17} style={{ color: C.navy900 }} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate" style={{ color: C.slate900 }}>{p.name}</div>
                <div className="text-xs" style={{ color: C.slate400 }}>{p.category} · Last paid {fmtMoney(p.lastAmount)} on {fmtDate(p.lastDate)}</div>
              </div>
            </div>
            <Btn size="sm" variant="outline" onClick={() => { setScheduling(p); setAmount(p.lastAmount.toString()); }}>Pay</Btn>
          </Card>
        ))}
      </div>

      <Modal open={!!scheduling} onClose={() => setScheduling(null)} title={`Pay ${scheduling?.name || ""}`}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Pay from">
            <Select>{accounts.map((a) => <option key={a.id}>{a.name}</option>)}</Select>
          </Field>
          <Field label="Amount">
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm" style={{ color: C.slate400 }}>$</span>
              <Input className="!pl-7" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} />
            </div>
          </Field>
          <Field label="Payment date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
          <Btn type="submit" className="w-full" icon={Check}>Schedule payment</Btn>
        </form>
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add a new payee">
        <form onSubmit={(e) => { e.preventDefault(); notify("Payee added."); setAddOpen(false); }} className="space-y-4">
          <Field label="Payee name"><Input placeholder="e.g. City Water Utility" required /></Field>
          <Field label="Account / reference number"><Input placeholder="Your account number with them" required /></Field>
          <Btn type="submit" className="w-full" icon={Plus}>Add payee</Btn>
        </form>
      </Modal>
    </div>
  );
}

function LoansPage({ loans, notify }) {
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyAmount, setApplyAmount] = useState("25000");
  const [applyTerm, setApplyTerm] = useState("36");
  const rate = 6.4;
  const monthly = useMemo(() => {
    const p = parseFloat(applyAmount) || 0, n = parseInt(applyTerm) || 1, r = rate / 100 / 12;
    return r === 0 ? p / n : (p * r) / (1 - Math.pow(1 + r, -n));
  }, [applyAmount, applyTerm]);

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-5">
        {loans.map((l) => (
          <Card key={l.id}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: C.slate400 }}>{l.term}</div>
                <h3 className="font-display font-bold text-base" style={{ color: C.navy900 }}>{l.type}</h3>
              </div>
              <Badge tone="gold">{l.rate}% APR</Badge>
            </div>
            <div className="font-mono text-2xl font-bold mb-1" style={{ color: C.navy900 }}>{fmtMoney(l.balance)}</div>
            <div className="text-xs mb-4" style={{ color: C.slate400 }}>remaining of {fmtMoney(l.originalAmount)} original principal</div>
            <div className="h-2 rounded-full overflow-hidden mb-4" style={{ background: C.slate200 }}>
              <div className="h-full" style={{ width: `${100 - (l.balance / l.originalAmount) * 100}%`, background: C.green }} />
            </div>
            <div className="flex justify-between text-sm">
              <span style={{ color: C.slate500 }}>Next payment</span>
              <span className="font-mono font-semibold">{fmtMoney(l.payment)} · {fmtDate(l.nextDue)}</span>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-display font-bold text-base" style={{ color: C.navy900 }}>Loan calculator</h3>
        </div>
        <div className="grid md:grid-cols-2 gap-6 items-start">
          <div className="space-y-4">
            <Field label={`Loan amount — ${fmtMoney(parseFloat(applyAmount) || 0)}`}>
              <input type="range" min={2000} max={100000} step={500} value={applyAmount} onChange={(e) => setApplyAmount(e.target.value)} className="w-full" style={{ accentColor: C.gold }} />
            </Field>
            <Field label={`Term — ${applyTerm} months`}>
              <input type="range" min={12} max={84} step={6} value={applyTerm} onChange={(e) => setApplyTerm(e.target.value)} className="w-full" style={{ accentColor: C.gold }} />
            </Field>
          </div>
          <div className="rounded-xl p-5 text-center" style={{ background: C.slate50 }}>
            <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: C.slate400 }}>Estimated monthly payment</div>
            <div className="font-mono text-3xl font-bold" style={{ color: C.navy900 }}>{fmtMoney(monthly)}</div>
            <div className="text-xs mt-1" style={{ color: C.slate400 }}>at {rate}% APR</div>
            <Btn className="mt-4 w-full" icon={Send} onClick={() => setApplyOpen(true)}>Apply now</Btn>
          </div>
        </div>
      </Card>

      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title="Loan application">
        <form onSubmit={(e) => { e.preventDefault(); notify("Application submitted for review."); setApplyOpen(false); }} className="space-y-4">
          <div className="rounded-lg p-3 text-sm" style={{ background: C.slate50 }}>
            Requesting <span className="font-semibold">{fmtMoney(parseFloat(applyAmount) || 0)}</span> over <span className="font-semibold">{applyTerm} months</span> (~{fmtMoney(monthly)}/mo)
          </div>
          <Field label="Purpose of loan">
            <Select><option>Debt consolidation</option><option>Home improvement</option><option>Major purchase</option><option>Other</option></Select>
          </Field>
          <Btn type="submit" className="w-full" icon={Check}>Submit application</Btn>
        </form>
      </Modal>
    </div>
  );
}

function StatementsPage({ notify, customer, accounts }) {
  const downloadStatement = (statement) => {
    const account = accounts?.[0];
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const left = 48; let y = 54;
    doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.text("ROFIN PRIVATE BANKING", left, y); y += 28;
    doc.setFont("helvetica", "normal"); doc.setFontSize(12); doc.text(`ACCOUNT STATEMENT — ${statement.label.toUpperCase()}`, left, y); y += 34;
    doc.setFontSize(10); doc.text(`Statement reference: ${statement.id}`, left, y); y += 18;
    doc.text(`Account holder: ${customer?.name || "Account holder"}`, left, y); y += 18;
    doc.text(`Customer ID: ${customer?.id || "—"}`, left, y); y += 18;
    doc.text(`Account: ${account?.name || "Account"} ••••${account?.number || "—"}`, left, y); y += 18;
    doc.text(`Currency: ${account?.currency || "USD"}`, left, y); y += 30;
    doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text("Summary", left, y); y += 20;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    doc.text(`Opening balance: ${fmtMoney(account?.balance || 0)}`, left, y); y += 18;
    doc.text(`Closing balance: ${fmtMoney(account?.balance || 0)}`, left, y); y += 18;
    doc.text(`Transactions shown: ${account?.transactions?.length || 0}`, left, y); y += 30;
    doc.setFont("helvetica", "bold"); doc.text("Recent transactions", left, y); y += 18;
    doc.setFont("helvetica", "normal");
    (account?.transactions || []).slice(0, 12).forEach((t) => { if (y > 760) { doc.addPage(); y = 54; } doc.text(fmtDate(t.date), left, y); doc.text(String(t.merchant).slice(0, 48), 125, y); doc.text(fmtMoney(t.amount), 450, y, { align: "right" }); y += 17; });
    doc.setFontSize(9); doc.setTextColor(90, 105, 124); doc.text("RoFin Private Banking • Account statement", left, 806);
    doc.save(`RoFin-Statement-${statement.label.replace(/\\s+/g, "-")}.pdf`);
    notify(`${statement.label} statement downloaded.`);
  };
  return <Card><h3 className="font-display font-bold text-base mb-1" style={{ color: C.navy900 }}>Monthly statements</h3><p className="text-sm mb-4" style={{ color: C.slate500 }}>Download a formatted PDF statement for your account.</p><div>{STATEMENTS.map((s) => <div key={s.id} className="flex items-center justify-between py-3" style={{ borderBottom: `1px solid ${C.slate200}` }}><div className="flex items-center gap-3"><FileText size={17} style={{ color: C.slate400 }} /><div><div className="text-sm font-medium" style={{ color: C.slate900 }}>{s.label}</div><div className="text-xs" style={{ color: C.slate400 }}>PDF statement</div></div></div><Btn size="sm" variant="outline" icon={Download} onClick={() => downloadStatement(s)}>Download</Btn></div>)}</div></Card>;
}

function SettingsPage({ notify, role, customer, onCustomerUpdate }) {
  const [tab, setTab] = useState("profile");
  const tabs = [["profile", "Profile"], ["security", "Security"], ["verification", "Verification"], ["notifications", "Notifications"]];
  const [twoFA, setTwoFA] = useState(true); const [emailAlerts, setEmailAlerts] = useState(true); const [smsAlerts, setSmsAlerts] = useState(true);
  const [profile, setProfile] = useState({ first: customer?.name?.split(" ")[0] || "", last: customer?.name?.split(" ").slice(1).join(" ") || "", email: customer?.email || "", phone: customer?.phone || "", address: customer?.address || "" });
  const saveProfile = (e) => { e.preventDefault(); const updated = { ...customer, name: `${profile.first} ${profile.last}`.trim(), email: profile.email.trim().toLowerCase(), phone: profile.phone.trim(), address: profile.address.trim() }; onCustomerUpdate(updated); notify("Profile updated."); };
  return <div className="grid md:grid-cols-[190px_1fr] gap-6"><div className="flex md:flex-col gap-1 overflow-x-auto">{tabs.map(([id, label]) => <button key={id} onClick={() => setTab(id)} className="text-left px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap" style={{ background: tab === id ? C.navy900 : "transparent", color: tab === id ? C.white : C.slate500 }}>{label}</button>)}</div><Card>
    {tab === "profile" && <form onSubmit={saveProfile} className="space-y-4 max-w-md"><div className="rounded-xl p-4 mb-4" style={{ background: C.slate50 }}><div className="text-xs uppercase tracking-wide font-semibold" style={{ color: C.slate400 }}>Customer ID</div><div className="font-mono text-sm mt-1" style={{ color: C.navy900 }}>{customer?.id}</div></div><div className="grid grid-cols-2 gap-3"><Field label="First name"><Input value={profile.first} onChange={(e) => setProfile((p) => ({ ...p, first: e.target.value }))} /></Field><Field label="Last name"><Input value={profile.last} onChange={(e) => setProfile((p) => ({ ...p, last: e.target.value }))} /></Field></div><Field label="Email"><Input type="email" autoComplete="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} /></Field><Field label="Phone"><Input type="tel" autoComplete="tel" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} /></Field><Field label="Mailing address"><Input value={profile.address} onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))} /></Field><Btn type="submit" icon={Check}>Save changes</Btn></form>}
    {tab === "security" && <div className="space-y-5 max-w-md"><div className="flex items-center justify-between"><div><div className="text-sm font-semibold" style={{ color: C.slate900 }}>Multi-factor authentication</div><div className="text-xs" style={{ color: C.slate400 }}>Require a verification code at sign-in.</div></div><button onClick={() => setTwoFA((v) => !v)} className="w-11 h-6 rounded-full relative" style={{ background: twoFA ? C.gold : C.slate200 }}><span className="absolute top-0.5 w-5 h-5 rounded-full bg-white" style={{ left: twoFA ? 22 : 2 }} /></button></div><div className="pt-4" style={{ borderTop: `1px solid ${C.slate200}` }}><div className="text-sm font-semibold mb-3" style={{ color: C.slate900 }}>Change password</div><form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const current = f.get("current"); const next = f.get("next"); if (!next || next.length < 8) { notify("New password must contain at least 8 characters.", "error"); return; } const hash = await hashCredential(current); if (hash !== customer?.passwordHash) { notify("Current password is incorrect.", "error"); return; } const updated = { ...customer, passwordHash: await hashCredential(next) }; onCustomerUpdate(updated); const cs = getStoredCustomers().map((c) => c.id === updated.id ? updated : c); saveStoredCustomers(cs); notify("Password updated successfully."); e.currentTarget.reset(); }} className="space-y-3"><Field label="Current password"><Input name="current" type="password" autoComplete="current-password" required /></Field><Field label="New password"><Input name="next" type="password" autoComplete="new-password" required /></Field><Btn type="submit" size="sm" icon={KeyRound}>Update password</Btn></form></div><div className="pt-4 flex items-center gap-2 text-xs" style={{ borderTop: `1px solid ${C.slate200}`, color: C.slate400 }}><Lock size={13} /> Recent security activity is available to you and your bank's security team.</div></div>}
    {tab === "verification" && <div className="space-y-4 max-w-xl"><div className="text-sm font-semibold" style={{ color: C.navy900 }}>Identity verification status</div>{[["Email verification", customer?.verification?.email], ["Phone verification", customer?.verification?.phone], ["Identity document", customer?.verification?.identity], ["Face verification", customer?.verification?.face]].map(([label, ok]) => <div key={label} className="flex items-center justify-between rounded-xl p-4" style={{ border: `1px solid ${C.slate200}` }}><span className="text-sm" style={{ color: C.slate900 }}>{label}</span><Badge tone={ok ? "green" : "gold"}>{ok ? (label.includes("Identity") ? "Submitted" : label.includes("Face") ? "Completed" : "Verified") : "Required"}</Badge></div>)}<div className="rounded-xl p-4 text-xs" style={{ background: C.slate50, color: C.slate500 }}>High-risk actions can require step-up verification, device checks, and additional identity evidence.</div></div>}
    {tab === "notifications" && <div className="space-y-4 max-w-md">{[["Email transaction alerts", emailAlerts, setEmailAlerts], ["SMS transfer alerts", smsAlerts, setSmsAlerts], ["Security sign-in alerts", true, () => {}]].map(([label, val, set]) => <div key={label} className="flex items-center justify-between"><div className="text-sm font-medium" style={{ color: C.slate900 }}>{label}</div><button onClick={() => set((v) => !v)} className="w-11 h-6 rounded-full relative" style={{ background: val ? C.gold : C.slate200 }}><span className="absolute top-0.5 w-5 h-5 rounded-full bg-white" style={{ left: val ? 22 : 2 }} /></button></div>)}</div>}
  </Card></div>;
}

function SupportPage({ customer }) {
  const [messages, setMessages] = useState([{ from: "bot", text: `Hello ${customer?.name?.split(" ")[0] || "there"}, I'm the RoFin virtual assistant. How can I help today?` }]);
  const [draft, setDraft] = useState(""); const [agent, setAgent] = useState(false); const [typing, setTyping] = useState(false); const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing]);
  const suggestions = ["Where is my transfer?", "How do I freeze my card?", "I can't sign in", "I need help with a statement", "I want to speak to a person"];
  const reply = (text) => { const lower = text.toLowerCase(); if (lower.includes("person") || lower.includes("agent") || lower.includes("human")) { setAgent(true); return "I’m connecting you with a RoFin support specialist now."; } if (lower.includes("transfer")) return "I can help check a transfer, explain international settlement times, or guide you through an authorization step."; if (lower.includes("card")) return "You can freeze or unfreeze a card from Cards. If you suspect fraud, freeze it first and contact support."; if (lower.includes("statement")) return "Open Statements to download a formatted PDF. I can also help you locate a particular month."; if (lower.includes("sign") || lower.includes("password")) return "Use your registered email and password. If you need to change the password, open Settings → Security."; if (lower.includes("bill")) return "Bill Pay lets you add payees, choose an account, enter an amount and schedule the payment."; return "I can help with transfers, cards, statements, bill payments, login, security and account settings. What would you like to do?"; };
  const send = (text = draft) => { if (!text.trim()) return; setMessages((m) => [...m, { from: "user", text }]); setDraft(""); setTyping(true); setTimeout(() => { setTyping(false); setMessages((m) => [...m, { from: "bot", text: reply(text) }]); }, 550); };
  return <Card padded={false} className="max-w-3xl overflow-hidden flex flex-col" style={{ height: 620 }}><div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: `1px solid ${C.slate200}` }}><div className="flex items-center gap-3"><div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: C.navy900 }}><MessageCircle size={16} color={C.white} /></div><div><div className="text-sm font-semibold" style={{ color: C.slate900 }}>{agent ? "RoFin Support Specialist" : "RoFin Support"}</div><div className="text-xs flex items-center gap-1" style={{ color: C.green }}><span className="w-1.5 h-1.5 rounded-full" style={{ background: C.green }} />{agent ? "Agent connected" : "Online"}</div></div></div>{!agent && <Btn size="sm" variant="outline" onClick={() => send("I want to speak to a person")}>Talk to a person</Btn>}</div><div className="flex-1 overflow-y-auto p-5 space-y-3 mbk-scrollbar">{messages.map((m, i) => <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}><div className="max-w-[78%] px-4 py-2.5 rounded-2xl text-sm" style={{ background: m.from === "user" ? C.navy900 : C.slate50, color: m.from === "user" ? C.white : C.slate900 }}>{m.text}</div></div>)}{typing && <div className="text-xs" style={{ color: C.slate400 }}>Support is typing…</div>}<div ref={endRef} /></div><div className="px-4 py-3 flex gap-2 flex-wrap" style={{ borderTop: `1px solid ${C.slate200}` }}>{suggestions.map((q) => <button key={q} onClick={() => send(q)} className="text-xs px-3 py-2 rounded-full" style={{ background: C.slate50, color: C.slate500, border: `1px solid ${C.slate200}` }}>{q}</button>)}</div><form onSubmit={(e) => { e.preventDefault(); send(); }} className="p-3 flex gap-2" style={{ borderTop: `1px solid ${C.slate200}` }}><Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={agent ? "Message your support specialist…" : "Type a message…"} /><Btn type="submit" icon={Send}>Send</Btn></form></Card>;
}

/* ================= Root app ================= */

const PAGE_TITLES = {
  dashboard: "Dashboard", accounts: "Accounts", transfers: "Transfers", cards: "Cards",
  billpay: "Bill Pay", loans: "Loans", statements: "Statements", settings: "Settings",
  support: "Support", admin: "Staff Overview", "admin-customers": "Customer Management",
};

export default function BankApp() {
  const [authed, setAuthed] = useState(false); const [authView, setAuthView] = useState("login"); const [role, setRole] = useState("customer"); const [page, setPage] = useState("dashboard"); const [mobileOpen, setMobileOpen] = useState(false); const [toast, setToast] = useState(null);
  const [customer, setCustomer] = useState(() => { try { const id = localStorage.getItem("rofin_current_customer"); return getStoredCustomers().find((c) => c.id === id) || null; } catch { return null; } });
  const [accounts, setAccounts] = useState(INITIAL_ACCOUNTS); const [cards, setCards] = useState(INITIAL_CARDS); const [activeAccountId, setActiveAccountId] = useState(INITIAL_ACCOUNTS[0].id);
  useEffect(() => { if (customer?.id && role === "customer" && accounts?.length) { const updated = { ...customer, accounts }; setCustomer(updated); const stored = getStoredCustomers(); saveStoredCustomers(stored.map((x) => x.id === customer.id ? updated : x)); } }, [accounts]);
  const notify = (message, tone = "success") => { setToast({ message, tone }); setTimeout(() => setToast(null), 3200); };
  const applyCustomer = (c) => { setCustomer(c); if (c?.id) { localStorage.setItem("rofin_current_customer", c.id); saveStoredCustomers(getStoredCustomers().map((x) => x.id === c.id ? c : x)); } };
  const handleLogin = (asRole, c) => { setRole(asRole); if (c) { applyCustomer(c); const acct = c.accounts || INITIAL_ACCOUNTS; setAccounts(acct); setActiveAccountId(acct[0]?.id); setCards(INITIAL_CARDS.map((card) => ({ ...card, name: c.name.toUpperCase(), linkedAccount: acct[0]?.name || card.linkedAccount }))); } setPage(asRole === "admin" ? "admin" : "dashboard"); setAuthed(true); notify(asRole === "admin" ? "Welcome to the staff console." : `Welcome back, ${c?.name?.split(" ")[0] || "Customer"}.`); };
  const handleSignup = (c) => handleLogin("customer", c);
  const handleLogout = () => { setAuthed(false); setAuthView("login"); setCustomer(null); localStorage.removeItem("rofin_current_customer"); };
  if (!authed) return <div className="mbk"><style>{FONT_STYLES}</style>{authView === "login" ? <LoginScreen onLogin={handleLogin} goSignup={() => setAuthView("signup")} /> : <SignupScreen goLogin={() => setAuthView("login")} onSignedUp={handleSignup} />}</div>;
  return <div className="mbk min-h-screen flex" style={{ background: C.offwhite }}><style>{FONT_STYLES}</style><Sidebar page={page} setPage={setPage} role={role} onLogout={handleLogout} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} /><div className="flex-1 min-w-0 flex flex-col"><Topbar title={PAGE_TITLES[page] || "RoFin"} setMobileOpen={setMobileOpen} role={role} accounts={accounts} activeAccountId={activeAccountId} setActiveAccountId={setActiveAccountId} customer={customer} setPage={setPage} onLogout={handleLogout} /><main className="flex-1 p-5 md:p-8 mbk-scrollbar overflow-y-auto">
    {role === "customer" && page === "dashboard" && <DashboardPage accounts={accounts} setPage={setPage} notify={notify} customer={customer} />}
    {role === "customer" && page === "accounts" && <AccountsPage accounts={accounts} activeAccountId={activeAccountId} setActiveAccountId={setActiveAccountId} />}
    {role === "customer" && page === "transfers" && <TransfersPage accounts={accounts} setAccounts={setAccounts} notify={notify} />}
    {role === "customer" && page === "cards" && <CardsPage cards={cards} setCards={setCards} notify={notify} customer={customer} />}
    {role === "customer" && page === "billpay" && <BillPayPage payees={PAYEES} accounts={accounts} notify={notify} />}
    {role === "customer" && page === "loans" && <LoansPage loans={LOANS} notify={notify} />}
    {role === "customer" && page === "statements" && <StatementsPage notify={notify} customer={customer} accounts={accounts} />}
    {role === "customer" && page === "support" && <SupportPage customer={customer} />}
    {page === "settings" && <SettingsPage notify={notify} role={role} customer={customer} onCustomerUpdate={applyCustomer} />}
    {role === "admin" && page === "admin" && <AdminOverview setPage={setPage} />}
    {role === "admin" && page === "admin-customers" && <AdminCustomers notify={notify} />}
  </main></div><Toast toast={toast} /></div>;
}

