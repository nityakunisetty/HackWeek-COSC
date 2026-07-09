import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import {
  Plus, Pencil, Trash2, ChevronLeft, ChevronRight, X, AlertTriangle,
  LayoutDashboard, ListOrdered, PiggyBank, Check, Sun, Moon,
} from "lucide-react";

/* ---------------------------------------------------------------------- */
/*  Tokens                                                                 */
/* ---------------------------------------------------------------------- */
const LIGHT_TOKENS = {
  paper: "#EAE3CF",
  paperDark: "#DED4B6",
  white: "#FBF8F0",
  ink: "#242C21",
  inkSoft: "#5B6350",
  green: "#2F5D50",
  greenDark: "#1E3E35",
  rust: "#A8432B",
  gold: "#B98B3E",
  line: "#C7BD9C",
};

const DARK_TOKENS = {
  paper: "#1B211A",
  paperDark: "#242C21",
  white: "#242B22",
  ink: "#EAE6D9",
  inkSoft: "#A6AC98",
  green: "#5FA98F",
  greenDark: "#8FCBB3",
  rust: "#E0765A",
  gold: "#D6AA5C",
  line: "#3B4536",
};

// Mutable token object -- properties are reassigned in place so every
// component reading T.xxx at render time picks up the active theme.
const T = { ...LIGHT_TOKENS };

function applyTheme(isDark) {
  Object.assign(T, isDark ? DARK_TOKENS : LIGHT_TOKENS);
}

const DEFAULT_CATEGORIES = [
  { id: "food", name: "Food & Dining", icon: "\uD83C\uDF7D\uFE0F", color: "#A8432B" },
  { id: "transport", name: "Transport", icon: "\uD83D\uDE97", color: "#3C6E71" },
  { id: "housing", name: "Housing", icon: "\uD83C\uDFE0", color: "#2F5D50" },
  { id: "utilities", name: "Utilities", icon: "\uD83D\uDCA1", color: "#5B7290" },
  { id: "entertainment", name: "Entertainment", icon: "\uD83C\uDFAC", color: "#B98B3E" },
  { id: "shopping", name: "Shopping", icon: "\uD83D\uDECD\uFE0F", color: "#7C5A8C" },
  { id: "health", name: "Health", icon: "\u2695\uFE0F", color: "#4F6D3A" },
  { id: "other", name: "Other", icon: "\uD83D\uDCCE", color: "#8A8272" },
];

const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

const fmt = (n) => `\u20B9${Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const uid = () => Math.random().toString(36).slice(2, 10);
const ymKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

function seedExpenses() {
  const now = new Date();
  const mk = (daysAgo, cat, amt, desc) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    return { id: uid(), date: d.toISOString().slice(0, 10), categoryId: cat, amount: amt, description: desc };
  };
  return [
    mk(2, "food", 42.5, "Grocery run"),
    mk(4, "transport", 18, "Metro card top-up"),
    mk(6, "housing", 1200, "Rent"),
    mk(7, "utilities", 65.2, "Electricity bill"),
    mk(9, "entertainment", 32, "Movie night"),
    mk(11, "food", 27.75, "Dinner out"),
    mk(13, "shopping", 89.99, "New shoes"),
    mk(15, "health", 40, "Pharmacy"),
    mk(18, "food", 15.3, "Coffee & lunch"),
    mk(20, "transport", 55, "Fuel"),
    mk(35, "food", 60, "Groceries"),
    mk(40, "entertainment", 15, "Streaming subscription"),
    mk(48, "housing", 1200, "Rent"),
    mk(52, "shopping", 120, "Clothes"),
    mk(60, "utilities", 58, "Internet"),
  ];
}

/* ---------------------------------------------------------------------- */
/*  Persistence                                                            */
/* ---------------------------------------------------------------------- */
function useLedgerData() {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [budgets, setBudgets] = useState({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get("ledger-data", false);
        if (res && res.value) {
          const parsed = JSON.parse(res.value);
          setExpenses(parsed.expenses || []);
          setCategories(parsed.categories || DEFAULT_CATEGORIES);
          setBudgets(parsed.budgets || {});
        } else {
          const seeded = seedExpenses();
          setExpenses(seeded);
          setBudgets({ food: 300, transport: 150, housing: 1200, utilities: 150, entertainment: 80, shopping: 150, health: 100, other: 50 });
        }
      } catch (e) {
        const seeded = seedExpenses();
        setExpenses(seeded);
        setBudgets({ food: 300, transport: 150, housing: 1200, utilities: 150, entertainment: 80, shopping: 150, health: 100, other: 50 });
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    (async () => {
      try {
        await window.storage.set("ledger-data", JSON.stringify({ expenses, categories, budgets }), false);
      } catch (e) {
        /* ignore */
      }
    })();
  }, [expenses, categories, budgets, loaded]);

  return { expenses, setExpenses, categories, setCategories, budgets, setBudgets, loaded };
}

/* ---------------------------------------------------------------------- */
/*  Small UI atoms                                                         */
/* ---------------------------------------------------------------------- */
function CategoryBadge({ cat, small }) {
  if (!cat) return null;
  return (
    <span
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        padding: small ? "2px 8px" : "4px 10px",
        borderRadius: 3,
        background: cat.color + "1E",
        border: `1px solid ${cat.color}55`,
        color: T.ink,
        fontSize: small ? 11.5 : 13,
        fontFamily: "'IBM Plex Mono', monospace",
        whiteSpace: "nowrap",
      }}
    >
      <span>{cat.icon}</span>
      <span>{cat.name}</span>
    </span>
  );
}

function ProgressBar({ value, max, color }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const over = max > 0 && value > max;
  return (
    <div style={{ height: 8, background: T.paperDark, borderRadius: 2, overflow: "hidden", border: `1px solid ${T.line}` }}>
      <div
        style={{
          width: `${pct}%`, height: "100%",
          background: over ? T.rust : color,
          transition: "width 0.4s ease",
        }}
      />
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/*  Expense Form (modal)                                                   */
/* ---------------------------------------------------------------------- */
function ExpenseForm({ categories, initial, onSave, onClose }) {
  const [date, setDate] = useState(initial?.date || new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState(initial?.amount != null ? String(initial.amount) : "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId || categories[0]?.id);
  const [description, setDescription] = useState(initial?.description || "");
  const [error, setError] = useState("");

  const submit = () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { setError("Enter an amount greater than zero."); return; }
    if (!date) { setError("Pick a date."); return; }
    if (!description.trim()) { setError("Add a short description."); return; }
    onSave({
      id: initial?.id || uid(),
      date, amount: amt, categoryId, description: description.trim(),
    });
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, background: "rgba(30,26,18,0.45)",
        display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: T.white, width: 420, maxWidth: "100%", borderRadius: 4,
          border: `1px solid ${T.line}`, boxShadow: "0 20px 50px rgba(20,20,10,0.35)",
          padding: 24, position: "relative",
        }}
      >
        <button onClick={onClose} style={{ position: "absolute", top: 14, right: 14, background: "none", border: "none", cursor: "pointer", color: T.inkSoft }}>
          <X size={18} />
        </button>
        <h2 style={{ fontFamily: "'Roboto Slab', serif", fontSize: 20, color: T.greenDark, margin: "0 0 4px" }}>
          {initial ? "Edit entry" : "New entry"}
        </h2>
        <p style={{ fontSize: 12.5, color: T.inkSoft, margin: "0 0 18px" }}>Record a line in the ledger.</p>

        <label style={labelStyle}>Date</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />

        <label style={labelStyle}>Amount</label>
        <div style={{ position: "relative" }}>
          <span style={{ position: "absolute", left: 10, top: 10, color: T.inkSoft, fontFamily: "'IBM Plex Mono', monospace" }}>\u20B9</span>
          <input
            type="number" step="0.01" min="0" value={amount} placeholder="0.00"
            onChange={(e) => setAmount(e.target.value)}
            style={{ ...inputStyle, paddingLeft: 22, fontFamily: "'IBM Plex Mono', monospace" }}
          />
        </div>

        <label style={labelStyle}>Category</label>
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} style={inputStyle}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
          ))}
        </select>

        <label style={labelStyle}>Description</label>
        <input
          type="text" value={description} placeholder="e.g. Grocery run"
          onChange={(e) => setDescription(e.target.value)}
          style={inputStyle}
        />

        {error && (
          <div style={{ color: T.rust, fontSize: 12.5, marginTop: 8, display: "flex", gap: 6, alignItems: "center" }}>
            <AlertTriangle size={14} /> {error}
          </div>
        )}

        <div style={{ display: "flex", gap: 10, marginTop: 22 }}>
          <button onClick={onClose} style={secondaryBtn}>Cancel</button>
          <button onClick={submit} style={primaryBtn}>
            <Check size={15} /> Save entry
          </button>
        </div>
      </div>
    </div>
  );
}

const labelStyle = {
  display: "block", fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase",
  color: T.inkSoft, margin: "12px 0 5px", fontFamily: "'Inter', sans-serif", fontWeight: 600,
};
const inputStyle = {
  width: "100%", padding: "9px 10px", borderRadius: 3, border: `1px solid ${T.line}`,
  background: T.paper, fontSize: 14, color: T.ink, fontFamily: "'Inter', sans-serif",
  outline: "none", boxSizing: "border-box",
};
const primaryBtn = {
  flex: 1, background: T.green, color: T.white, border: "none", borderRadius: 3,
  padding: "10px 14px", fontSize: 13.5, fontWeight: 600, cursor: "pointer",
  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
  fontFamily: "'Inter', sans-serif",
};
const secondaryBtn = {
  flex: 1, background: "transparent", color: T.inkSoft, border: `1px solid ${T.line}`,
  borderRadius: 3, padding: "10px 14px", fontSize: 13.5, cursor: "pointer",
  fontFamily: "'Inter', sans-serif",
};

/* ---------------------------------------------------------------------- */
/*  Dashboard                                                              */
/* ---------------------------------------------------------------------- */
function Dashboard({ monthExpenses, categories, budgets, allExpenses, monthDate }) {
  const byCategory = useMemo(() => {
    const map = {};
    monthExpenses.forEach((e) => { map[e.categoryId] = (map[e.categoryId] || 0) + e.amount; });
    return categories
      .map((c) => ({ ...c, total: map[c.id] || 0 }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [monthExpenses, categories]);

  const total = monthExpenses.reduce((s, e) => s + e.amount, 0);
  const totalBudget = Object.values(budgets).reduce((s, v) => s + (Number(v) || 0), 0);
  const topCat = byCategory[0];

  const trend = useMemo(() => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(monthDate.getFullYear(), monthDate.getMonth() - i, 1);
      const key = ymKey(d);
      const sum = allExpenses.filter((e) => ymKey(new Date(e.date)) === key).reduce((s, e) => s + e.amount, 0);
      months.push({ label: MONTH_NAMES[d.getMonth()].slice(0, 3), value: Math.round(sum * 100) / 100 });
    }
    return months;
  }, [allExpenses, monthDate]);

  const pieData = byCategory.map((c) => ({ name: c.name, value: Math.round(c.total * 100) / 100, color: c.color }));

  return (
    <div>
      {/* summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginBottom: 22 }}>
        <SummaryCard label="Spent this month" value={fmt(total)} accent={T.green} />
        <SummaryCard
          label="Budget remaining"
          value={fmt(totalBudget - total)}
          accent={totalBudget - total < 0 ? T.rust : T.gold}
          negative={totalBudget - total < 0}
        />
        <SummaryCard label="Entries logged" value={String(monthExpenses.length)} accent={T.inkSoft} />
        <SummaryCard label="Top category" value={topCat ? `${topCat.icon} ${topCat.name}` : "\u2014"} accent={T.green} small />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 18 }} className="ledger-grid">
        {/* donut chart */}
        <Panel title="Spending by category">
          {pieData.length === 0 ? (
            <EmptyNote text="No entries this month yet." />
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <div style={{ width: 190, height: 190 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                      {pieData.map((d, i) => <Cell key={i} fill={d.color} stroke={T.white} strokeWidth={2} />)}
                    </Pie>
                    <Tooltip formatter={(v) => fmt(v)} contentStyle={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, borderRadius: 4, border: `1px solid ${T.line}` }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ flex: 1, minWidth: 140 }}>
                {pieData.map((d, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", borderBottom: `1px dashed ${T.line}` }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ width: 9, height: 9, borderRadius: 2, background: d.color, display: "inline-block" }} />
                      {d.name}
                    </span>
                    <span style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{fmt(d.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Panel>

        {/* trend chart */}
        <Panel title="6-month trend">
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={trend} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={T.line} strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 11.5, fill: T.inkSoft, fontFamily: "IBM Plex Mono" }} axisLine={{ stroke: T.line }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: T.inkSoft, fontFamily: "IBM Plex Mono" }} axisLine={false} tickLine={false} width={54} tickFormatter={(v) => `\u20B9${v}`} />
                <Tooltip formatter={(v) => fmt(v)} contentStyle={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, borderRadius: 4, border: `1px solid ${T.line}` }} />
                <Bar dataKey="value" fill={T.green} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* budget progress */}
      <Panel title="Budget progress" style={{ marginTop: 18 }}>
        {categories.filter((c) => budgets[c.id] > 0).length === 0 ? (
          <EmptyNote text="No budgets set yet. Head to the Budgets tab to set limits." />
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {categories.filter((c) => budgets[c.id] > 0).map((c) => {
              const spent = byCategory.find((b) => b.id === c.id)?.total || 0;
              const limit = Number(budgets[c.id]) || 0;
              const over = spent > limit;
              return (
                <div key={c.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {c.icon} {c.name} {over && <AlertTriangle size={13} color={T.rust} />}
                    </span>
                    <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: over ? T.rust : T.inkSoft }}>
                      {fmt(spent)} / {fmt(limit)}
                    </span>
                  </div>
                  <ProgressBar value={spent} max={limit} color={c.color} />
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* receipt-style summary, signature element */}
      <ReceiptSummary monthDate={monthDate} byCategory={byCategory} total={total} />
    </div>
  );
}

function SummaryCard({ label, value, accent, negative, small }) {
  return (
    <div style={{ background: T.white, border: `1px solid ${T.line}`, borderRadius: 4, padding: "14px 16px", borderTop: `3px solid ${accent}` }}>
      <div style={{ fontSize: 10.5, textTransform: "uppercase", letterSpacing: "0.07em", color: T.inkSoft, marginBottom: 6, fontFamily: "'Inter', sans-serif", fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: small ? 15 : 22, fontFamily: small ? "'Inter', sans-serif" : "'IBM Plex Mono', monospace", color: negative ? T.rust : T.ink, fontWeight: 600 }}>
        {negative ? `-${value.replace("-", "")}` : value}
      </div>
    </div>
  );
}

function Panel({ title, children, style }) {
  return (
    <div style={{ background: T.white, border: `1px solid ${T.line}`, borderRadius: 4, padding: 18, ...style }}>
      <h3 style={{ fontFamily: "'Roboto Slab', serif", fontSize: 14.5, color: T.greenDark, margin: "0 0 14px", textTransform: "uppercase", letterSpacing: "0.03em" }}>{title}</h3>
      {children}
    </div>
  );
}

function EmptyNote({ text }) {
  return <div style={{ fontSize: 13, color: T.inkSoft, fontStyle: "italic", padding: "20px 0", textAlign: "center" }}>{text}</div>;
}

function ReceiptSummary({ monthDate, byCategory, total }) {
  return (
    <div style={{ marginTop: 22, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          background: T.white, width: 280, padding: "20px 18px 14px", fontFamily: "'IBM Plex Mono', monospace",
          color: T.ink, fontSize: 12.5, boxShadow: "0 8px 20px rgba(20,20,10,0.15)",
          clipPath: "polygon(0% 0%,100% 0%,100% 97%,96% 100%,92% 97%,88% 100%,84% 97%,80% 100%,76% 97%,72% 100%,68% 97%,64% 100%,60% 97%,56% 100%,52% 97%,48% 100%,44% 97%,40% 100%,36% 97%,32% 100%,28% 97%,24% 100%,20% 97%,16% 100%,12% 97%,8% 100%,4% 97%,0% 100%)",
          paddingBottom: 26,
        }}
      >
        <div style={{ textAlign: "center", fontFamily: "'Roboto Slab', serif", fontSize: 14, letterSpacing: "0.06em", marginBottom: 2 }}>EXPENSE TRACKER</div>
        <div style={{ textAlign: "center", fontSize: 10.5, color: T.inkSoft, marginBottom: 10 }}>
          {MONTH_NAMES[monthDate.getMonth()]} {monthDate.getFullYear()} \u00b7 summary
        </div>
        <div style={{ borderTop: `1px dashed ${T.line}`, margin: "8px 0" }} />
        {byCategory.length === 0 && <div style={{ textAlign: "center", color: T.inkSoft, padding: "8px 0" }}>-- no entries --</div>}
        {byCategory.map((c) => (
          <div key={c.id} style={{ display: "flex", justifyContent: "space-between", padding: "2px 0" }}>
            <span>{c.icon} {c.name.toUpperCase()}</span>
            <span>{fmt(c.total)}</span>
          </div>
        ))}
        <div style={{ borderTop: `1px dashed ${T.line}`, margin: "8px 0" }} />
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 13.5 }}>
          <span>TOTAL</span><span>{fmt(total)}</span>
        </div>
        <div style={{ textAlign: "center", fontSize: 9.5, color: T.inkSoft, marginTop: 10 }}>thank you for keeping the books</div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/*  Transactions view                                                      */
/* ---------------------------------------------------------------------- */
function Transactions({ monthExpenses, categories, onEdit, onDelete, onAdd }) {
  const [filter, setFilter] = useState("all");
  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const rows = useMemo(() => {
    const list = filter === "all" ? monthExpenses : monthExpenses.filter((e) => e.categoryId === filter);
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [monthExpenses, filter]);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ ...inputStyle, width: "auto", fontSize: 13 }}>
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
        </select>
        <button onClick={onAdd} style={{ ...primaryBtn, flex: "none" }}>
          <Plus size={15} /> Add entry
        </button>
      </div>

      {rows.length === 0 ? (
        <div style={{ background: T.white, border: `1px solid ${T.line}`, borderRadius: 4, padding: 40 }}>
          <EmptyNote text="No entries for this filter yet. Add one to start the ledger." />
        </div>
      ) : (
        <div style={{ background: T.white, border: `1px solid ${T.line}`, borderRadius: 4, overflow: "hidden" }}>
          {rows.map((e, i) => (
            <div
              key={e.id}
              style={{
                display: "flex", alignItems: "center", gap: 12, padding: "12px 16px",
                borderBottom: i === rows.length - 1 ? "none" : `1px solid ${T.paperDark}`,
              }}
            >
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: T.inkSoft, width: 78 }}>{e.date}</div>
              <div style={{ flex: 1, minWidth: 120, fontSize: 14 }}>{e.description}</div>
              <CategoryBadge cat={catMap[e.categoryId]} small />
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 14, fontWeight: 600, width: 90, textAlign: "right" }}>{fmt(e.amount)}</div>
              <button onClick={() => onEdit(e)} style={iconBtn}><Pencil size={14} /></button>
              <button onClick={() => onDelete(e.id)} style={iconBtn}><Trash2 size={14} color={T.rust} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const iconBtn = {
  background: "none", border: "none", cursor: "pointer", padding: 6, color: T.inkSoft, display: "flex",
};

/* ---------------------------------------------------------------------- */
/*  Budgets view                                                           */
/* ---------------------------------------------------------------------- */
function Budgets({ categories, budgets, setBudgets, monthExpenses }) {
  const spentByCategory = useMemo(() => {
    const m = {};
    monthExpenses.forEach((e) => { m[e.categoryId] = (m[e.categoryId] || 0) + e.amount; });
    return m;
  }, [monthExpenses]);

  const update = (id, val) => setBudgets((prev) => ({ ...prev, [id]: val }));

  return (
    <div style={{ background: T.white, border: `1px solid ${T.line}`, borderRadius: 4, padding: 18 }}>
      <h3 style={{ fontFamily: "'Roboto Slab', serif", fontSize: 14.5, color: T.greenDark, margin: "0 0 4px" }}>Monthly budget limits</h3>
      <p style={{ fontSize: 12.5, color: T.inkSoft, margin: "0 0 18px" }}>Set a ceiling per category. The dashboard will flag anything that runs over.</p>
      <div style={{ display: "grid", gap: 16 }}>
        {categories.map((c) => {
          const limit = Number(budgets[c.id]) || 0;
          const spent = spentByCategory[c.id] || 0;
          return (
            <div key={c.id} style={{ display: "grid", gridTemplateColumns: "170px 1fr 110px", gap: 12, alignItems: "center" }} className="budget-row">
              <span style={{ fontSize: 13.5, display: "flex", alignItems: "center", gap: 6 }}>{c.icon} {c.name}</span>
              <ProgressBar value={spent} max={limit} color={c.color} />
              <div style={{ position: "relative" }}>
                <span style={{ position: "absolute", left: 9, top: 9, fontSize: 13, color: T.inkSoft, fontFamily: "'IBM Plex Mono', monospace" }}>\u20B9</span>
                <input
                  type="number" min="0" value={budgets[c.id] ?? ""} placeholder="0"
                  onChange={(e) => update(c.id, e.target.value === "" ? "" : Number(e.target.value))}
                  style={{ ...inputStyle, paddingLeft: 20, fontFamily: "'IBM Plex Mono', monospace", fontSize: 13 }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/*  App shell                                                              */
/* ---------------------------------------------------------------------- */
export default function App() {
  const { expenses, setExpenses, categories, budgets, setBudgets, loaded } = useLedgerData();
  const [tab, setTab] = useState("dashboard");
  const [monthDate, setMonthDate] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [dark, setDark] = useState(false);
  const [themeLoaded, setThemeLoaded] = useState(false);

  // Load saved theme preference once on mount.
  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get("ledger-theme", false);
        if (res && res.value) setDark(res.value === "dark");
      } catch (e) {
        /* default to light */
      } finally {
        setThemeLoaded(true);
      }
    })();
  }, []);

  // Keep the shared token object in sync with the chosen theme and persist it.
  useEffect(() => {
    applyTheme(dark);
    if (!themeLoaded) return;
    (async () => {
      try {
        await window.storage.set("ledger-theme", dark ? "dark" : "light", false);
      } catch (e) {
        /* ignore */
      }
    })();
  }, [dark, themeLoaded]);

  const monthKey = ymKey(monthDate);
  const monthExpenses = useMemo(() => expenses.filter((e) => ymKey(new Date(e.date)) === monthKey), [expenses, monthKey]);

  const saveExpense = useCallback((exp) => {
    setExpenses((prev) => {
      const exists = prev.some((e) => e.id === exp.id);
      return exists ? prev.map((e) => (e.id === exp.id ? exp : e)) : [...prev, exp];
    });
    setFormOpen(false);
    setEditing(null);
  }, [setExpenses]);

  const deleteExpense = useCallback((id) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  }, [setExpenses]);

  const shiftMonth = (delta) => setMonthDate((d) => new Date(d.getFullYear(), d.getMonth() + delta, 1));

  const tabs = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "transactions", label: "Entries", icon: ListOrdered },
    { id: "budgets", label: "Budgets", icon: PiggyBank },
  ];

  if (!loaded) {
    return <div style={{ padding: 40, fontFamily: "'Inter', sans-serif", color: T.inkSoft }}>Opening the ledger…</div>;
  }

  return (
    <div className="ledger-root" style={{ background: T.paper, minHeight: "100%", fontFamily: "'Inter', sans-serif", color: T.ink }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Roboto+Slab:wght@500;700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; }
        body, .ledger-root, .ledger-root * { transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease; }
        input:focus, select:focus { border-color: ${T.green} !important; }
        @media (max-width: 720px) {
          .ledger-grid { grid-template-columns: 1fr !important; }
          .budget-row { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div style={{ maxWidth: 920, margin: "0 auto", padding: "28px 20px 60px" }}>
        {/* header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 22 }}>
          <div>
            <div style={{ fontFamily: "'Roboto Slab', serif", fontSize: 28, fontWeight: 700, color: T.greenDark, letterSpacing: "-0.01em" }}>Expense Tracker</div>
            <div style={{ fontSize: 12.5, color: T.inkSoft }}>a running account of where it all goes</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, background: T.white, border: `1px solid ${T.line}`, borderRadius: 4, padding: "6px 10px" }}>
              <button onClick={() => shiftMonth(-1)} style={iconBtn}><ChevronLeft size={16} /></button>
              <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13.5, minWidth: 130, textAlign: "center" }}>
                {MONTH_NAMES[monthDate.getMonth()]} {monthDate.getFullYear()}
              </span>
              <button onClick={() => shiftMonth(1)} style={iconBtn}><ChevronRight size={16} /></button>
            </div>
            <button
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle dark mode"
              style={{
                display: "flex", alignItems: "center", justifyContent: "center",
                width: 34, height: 34, background: T.white, border: `1px solid ${T.line}`,
                borderRadius: 4, cursor: "pointer", color: T.inkSoft,
              }}
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>

        {/* tabs styled like ledger dividers */}
        <div style={{ display: "flex", gap: 6, marginBottom: 20, borderBottom: `2px solid ${T.greenDark}` }}>
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  display: "flex", alignItems: "center", gap: 7, padding: "9px 16px",
                  background: active ? T.greenDark : "transparent",
                  color: active ? T.white : T.inkSoft,
                  border: "none", borderRadius: "4px 4px 0 0", cursor: "pointer",
                  fontSize: 13, fontWeight: 600, fontFamily: "'Inter', sans-serif",
                  transform: active ? "translateY(2px)" : "none",
                }}
              >
                <Icon size={15} /> {t.label}
              </button>
            );
          })}
        </div>

        {tab === "dashboard" && (
          <Dashboard monthExpenses={monthExpenses} categories={categories} budgets={budgets} allExpenses={expenses} monthDate={monthDate} />
        )}
        {tab === "transactions" && (
          <Transactions
            monthExpenses={monthExpenses}
            categories={categories}
            onAdd={() => { setEditing(null); setFormOpen(true); }}
            onEdit={(e) => { setEditing(e); setFormOpen(true); }}
            onDelete={deleteExpense}
          />
        )}
        {tab === "budgets" && (
          <Budgets categories={categories} budgets={budgets} setBudgets={setBudgets} monthExpenses={monthExpenses} />
        )}
      </div>

      {formOpen && (
        <ExpenseForm
          categories={categories}
          initial={editing}
          onSave={saveExpense}
          onClose={() => { setFormOpen(false); setEditing(null); }}
        />
      )}
    </div>
  );
}
