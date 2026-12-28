import { useState, useEffect } from 'react';

const API_URL = 'http://localhost:5000/api/transactions';
const CATEGORIES = ['Food & Dining', 'Transport', 'Academics & Books', 'Shopping', 'Bills & Utilities', 'Salary / Stipend', 'Other'];

export default function App() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dbConnected, setDbConnected] = useState(false);

  const [monthlyBudget, setMonthlyBudget] = useState(() => {
    return Number(localStorage.getItem('smart_budget_v1')) || 10000;
  });

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('EXPENSE');
  const [category, setCategory] = useState('Food & Dining');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');

  // Load transactions from PostgreSQL backend on startup
  useEffect(() => {
    fetch(API_URL)
      .then((res) => res.json())
      .then((data) => {
        setTransactions(data);
        setDbConnected(true);
        setLoading(false);
      })
      .catch(() => {
        setDbConnected(false);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    localStorage.setItem('smart_budget_v1', String(monthlyBudget));
  }, [monthlyBudget]);

  const totalIncome = transactions
    .filter((t) => t.type === 'INCOME')
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const expenses = transactions.filter((t) => t.type === 'EXPENSE');
  const totalExpense = expenses.reduce((sum, t) => sum + Number(t.amount), 0);
  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.round(((totalIncome - totalExpense) / totalIncome) * 100)) : 0;

  // AI Statistical Anomaly Detection (IQR Method)
  const getOutlierThreshold = () => {
    if (expenses.length < 4) return Infinity;
    const sorted = [...expenses].map((e) => Number(e.amount)).sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    return q3 + 1.5 * iqr;
  };

  const outlierThreshold = getOutlierThreshold();
  const anomalies = expenses.filter((e) => Number(e.amount) > outlierThreshold);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title.trim() || !amount || Number(amount) <= 0) return;

    const payload = {
      title: title.trim(),
      amount: Number(amount),
      type,
      category,
      date,
    };

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const created = await res.json();
      setTransactions([created, ...transactions]);
      setTitle('');
      setAmount('');
    } catch (err) {
      alert('Could not save to PostgreSQL. Make sure node server.js is running!');
    }
  };

  const handleDelete = async (id) => {
    try {
      await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
      setTransactions(transactions.filter((t) => t.id !== id));
    } catch (err) {
      alert('Failed to delete transaction from database.');
    }
  };

  const handleExportCSV = () => {
    const header = 'ID,Title,Type,Category,Amount,Date\n';
    const rows = transactions
      .map((t) => `${t.id},"${t.title.replace(/"/g, '""')}",${t.type},"${t.category}",${t.amount},${t.date}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'smart_expense_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredTransactions = transactions.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.category.toLowerCase().includes(search.toLowerCase());
    const matchesType = filterType === 'ALL' || t.type === filterType;
    return matchesSearch && matchesType;
  });

  const expenseByCategory = CATEGORIES.map((cat) => {
    const spent = expenses.filter((t) => t.category === cat).reduce((sum, t) => sum + Number(t.amount), 0);
    return { category: cat, spent };
  }).filter((item) => item.spent > 0);

  const budgetPct = monthlyBudget > 0 ? Math.min(100, Math.round((totalExpense / monthlyBudget) * 100)) : 0;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', color: '#0f172a', fontFamily: 'system-ui, -apple-system, sans-serif', padding: '24px' }}>
      <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
        {/* Header */}
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1 style={{ fontSize: '26px', fontWeight: '700', margin: 0, color: '#065f46' }}>Smart Expense Tracker</h1>
            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '14px' }}>Full-Stack React + Node.js + PostgreSQL + AI Anomaly Analytics</p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={handleExportCSV}
              style={{ backgroundColor: '#0f172a', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}
            >
              ⬇ Export CSV
            </button>
            <span style={{
              backgroundColor: dbConnected ? '#d1fae5' : '#fee2e2',
              color: dbConnected ? '#065f46' : '#991b1b',
              padding: '6px 14px',
              borderRadius: '999px',
              fontSize: '13px',
              fontWeight: '600'
            }}>
              {dbConnected ? '● PostgreSQL Connected' : '● Database Offline'}
            </span>
          </div>
        </header>

        {/* Top Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '20px' }}>
          <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '700' }}>ACCOUNT BALANCE</div>
            <div style={{ fontSize: '28px', fontWeight: '700', marginTop: '6px', color: balance >= 0 ? '#0f172a' : '#dc2626' }}>
              ₹{balance.toLocaleString('en-IN')}
            </div>
          </div>

          <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '700' }}>TOTAL INCOME (SAVINGS: {savingsRate}%)</div>
            <div style={{ fontSize: '28px', fontWeight: '700', marginTop: '6px', color: '#059669' }}>
              +₹{totalIncome.toLocaleString('en-IN')}
            </div>
          </div>

          <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '700' }}>TOTAL EXPENSES</div>
            <div style={{ fontSize: '28px', fontWeight: '700', marginTop: '6px', color: '#dc2626' }}>
              -₹{totalExpense.toLocaleString('en-IN')}
            </div>
          </div>

          <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '700' }}>AI ANOMALY ALERTS</div>
            <div style={{ fontSize: '28px', fontWeight: '700', marginTop: '6px', color: anomalies.length > 0 ? '#d97706' : '#059669' }}>
              {anomalies.length} {anomalies.length === 1 ? 'Outlier' : 'Outliers'}
            </div>
          </div>
        </div>

        {/* Monthly Budget Bar + AI Insight Banner */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', marginBottom: '24px' }}>
          <div style={{ backgroundColor: '#ffffff', padding: '18px 20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontWeight: '700', fontSize: '14px' }}>Monthly Budget Limit (₹)</span>
              <input
                type="number"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(Number(e.target.value))}
                style={{ width: '110px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: '600', textAlign: 'right' }}
              />
            </div>
            <div style={{ width: '100%', height: '10px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden', marginBottom: '6px' }}>
              <div
                style={{
                  width: `${budgetPct}%`,
                  height: '100%',
                  backgroundColor: budgetPct >= 90 ? '#dc2626' : budgetPct >= 75 ? '#d97706' : '#059669',
                }}
              />
            </div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              Used ₹{totalExpense.toLocaleString('en-IN')} of ₹{monthlyBudget.toLocaleString('en-IN')} ({budgetPct}%)
            </div>
          </div>

          <div style={{ backgroundColor: anomalies.length > 0 ? '#fffbeb' : '#ecfdf5', padding: '18px 20px', borderRadius: '12px', border: `1px solid ${anomalies.length > 0 ? '#fde68a' : '#a7f3d0'}` }}>
            <div style={{ fontWeight: '700', fontSize: '14px', color: anomalies.length > 0 ? '#92400e' : '#065f46', marginBottom: '6px' }}>
              {anomalies.length > 0 ? '⚠️ AI Spending Anomaly Detected (IQR Model)' : '✅ AI Spending Pattern Healthy'}
            </div>
            <p style={{ margin: 0, fontSize: '13px', color: anomalies.length > 0 ? '#78350f' : '#047857', lineHeight: 1.5 }}>
              {anomalies.length > 0
                ? `Flagged "${anomalies[0].title}" (₹${Number(anomalies[0].amount).toLocaleString('en-IN')}) — significantly above your typical expense threshold (₹${Math.round(outlierThreshold).toLocaleString('en-IN')}).`
                : 'Add 4+ expenses to activate statistical IQR outlier detection.'}
            </p>
          </div>
        </div>

        {/* Main 2-Column Layout */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <form onSubmit={handleAdd} style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <h2 style={{ fontSize: '17px', fontWeight: '700', marginTop: 0, marginBottom: '16px' }}>+ Add Transaction to PostgreSQL</h2>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                <button
                  type="button"
                  onClick={() => setType('EXPENSE')}
                  style={{
                    flex: 1, padding: '10px', borderRadius: '8px', border: 'none', fontWeight: '600', cursor: 'pointer',
                    backgroundColor: type === 'EXPENSE' ? '#dc2626' : '#f1f5f9',
                    color: type === 'EXPENSE' ? '#ffffff' : '#475569'
                  }}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => setType('INCOME')}
                  style={{
                    flex: 1, padding: '10px', borderRadius: '8px', border: 'none', fontWeight: '600', cursor: 'pointer',
                    backgroundColor: type === 'INCOME' ? '#059669' : '#f1f5f9',
                    color: type === 'INCOME' ? '#ffffff' : '#475569'
                  }}
                >
                  Income
                </button>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '4px' }}>Description</label>
                <input
                  type="text"
                  placeholder="e.g., Internship Stipend, Lunch, Books..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '4px' }}>Amount (₹)</label>
                  <input
                    type="number"
                    placeholder="500"
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '4px' }}>Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '4px' }}>Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: 'none', backgroundColor: '#059669', color: '#ffffff', fontWeight: '700', fontSize: '15px', cursor: 'pointer' }}
              >
                Save to Database
              </button>
            </form>

            <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <h2 style={{ fontSize: '17px', fontWeight: '700', marginTop: 0, marginBottom: '14px' }}>Spending by Category</h2>
              {expenseByCategory.length === 0 ? (
                <p style={{ color: '#64748b', fontSize: '14px' }}>Add expenses to see category distribution.</p>
              ) : (
                expenseByCategory.map((item) => {
                  const pct = totalExpense > 0 ? Math.round((item.spent / totalExpense) * 100) : 0;
                  return (
                    <div key={item.category} style={{ marginBottom: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: '600', marginBottom: '4px' }}>
                        <span>{item.category}</span>
                        <span>₹{item.spent.toLocaleString('en-IN')} ({pct}%)</span>
                      </div>
                      <div style={{ width: '100%', height: '8px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: '#059669' }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
              <h2 style={{ fontSize: '17px', fontWeight: '700', margin: 0 }}>PostgreSQL Records ({filteredTransactions.length})</h2>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              >
                <option value="ALL">All Types</option>
                <option value="INCOME">Income Only</option>
                <option value="EXPENSE">Expenses Only</option>
              </select>
            </div>

            <input
              type="text"
              placeholder="Search by title or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '16px', boxSizing: 'border-box' }}
            />

            {loading ? (
              <p style={{ color: '#64748b', textAlign: 'center', padding: '24px 0' }}>Loading records from PostgreSQL...</p>
            ) : filteredTransactions.length === 0 ? (
              <p style={{ color: '#64748b', textAlign: 'center', padding: '24px 0' }}>No records in PostgreSQL yet — add your first income or expense on the left!</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {filteredTransactions.map((tx) => {
                  const isOutlier = tx.type === 'EXPENSE' && Number(tx.amount) > outlierThreshold;
                  return (
                    <div
                      key={tx.id}
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderRadius: '10px', border: `1px solid ${isOutlier ? '#fcd34d' : '#f1f5f9'}`, backgroundColor: isOutlier ? '#fffbeb' : '#f8fafc' }}
                    >
                      <div>
                        <div style={{ fontWeight: '600', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {tx.title}
                          {isOutlier && (
                            <span style={{ fontSize: '11px', backgroundColor: '#fef3c7', color: '#92400e', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                              ⚠️ Unusual Spend
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                          {tx.category} • {tx.date}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontWeight: '700', fontSize: '15px', color: tx.type === 'INCOME' ? '#059669' : '#dc2626' }}>
                          {tx.type === 'INCOME' ? '+' : '-'}₹{Number(tx.amount).toLocaleString('en-IN')}
                        </span>
                        <button
                          onClick={() => handleDelete(tx.id)}
                          title="Delete"
                          style={{ border: 'none', backgroundColor: '#fee2e2', color: '#dc2626', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', fontWeight: '700' }}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
