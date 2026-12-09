import React, { useEffect, useState } from 'react';
import './budget.css';
import { budgetCategories, loadUserData, saveUserData } from '../data/userData';
import { USER_DATA_UPDATED_EVENT } from '../data/liveUpdates';
import { ExpenseForm } from './ExpenseForm';
import { downloadExpensesCsv } from './expenseCsv.mjs';

function centsToAmount(cents) {
  return (cents / 100).toFixed(2);
}

function amountToCents(amount) {
  return Math.round(Number(amount || 0) * 100);
}

function todayAsInputValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function createExpenseDraft() {
  return {
    description: '',
    amount: '',
    category: budgetCategories[0],
    date: todayAsInputValue(),
  };
}

function createBillDraft() {
  return {
    name: '',
    amount: '',
    category: 'Bills',
    dueDay: '1',
  };
}

function formatCurrency(cents) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

function formatExpenseDate(date) {
  const parsedDate = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsedDate.getTime()) ? date : parsedDate.toLocaleDateString();
}

export function Budget({ userId }) {
  const [savedData, setSavedData] = useState(null);
  const [income, setIncome] = useState({ primaryPaycheck: '0.00', otherIncome: '0.00' });
  const [categoryBudgets, setCategoryBudgets] = useState(() => Object.fromEntries(
    budgetCategories.map((category) => [category, '0.00']),
  ));
  const [statusMessage, setStatusMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [expenseDraft, setExpenseDraft] = useState(createExpenseDraft);
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [expenseSearch, setExpenseSearch] = useState('');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState('');
  const [billDraft, setBillDraft] = useState(createBillDraft);
  const [editingBillId, setEditingBillId] = useState(null);
  const searchTerm = expenseSearch.trim().toLowerCase();
  const visibleExpenses = (savedData?.expenses ?? []).filter((expense) => {
    const matchesSearch = !searchTerm || [
      expense.description,
      expense.category,
      expense.date,
    ].some((value) => String(value).toLowerCase().includes(searchTerm));
    const matchesCategory = !expenseCategoryFilter || expense.category === expenseCategoryFilter;
    return matchesSearch && matchesCategory;
  });

  useEffect(() => {
    let cancelled = false;
    loadUserData(userId)
      .then((data) => {
        if (cancelled) return;
        setSavedData(data);
        setIncome({
          primaryPaycheck: centsToAmount(data.monthlyIncomeCents.primaryPaycheck),
          otherIncome: centsToAmount(data.monthlyIncomeCents.otherIncome),
        });
        setCategoryBudgets(Object.fromEntries(
          budgetCategories.map((category) => [
            category,
            centsToAmount(data.categoryBudgetsCents[category]),
          ]),
        ));
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    async function refreshUserData() {
      try {
        const data = await loadUserData(userId);
        if (cancelled) return;
        setSavedData(data);
        setIncome({
          primaryPaycheck: centsToAmount(data.monthlyIncomeCents.primaryPaycheck),
          otherIncome: centsToAmount(data.monthlyIncomeCents.otherIncome),
        });
        setCategoryBudgets(Object.fromEntries(
          budgetCategories.map((category) => [
            category,
            centsToAmount(data.categoryBudgetsCents[category]),
          ]),
        ));
        setLoadError('');
      } catch (error) {
        if (!cancelled) setLoadError(error.message);
      }
    }

    window.addEventListener(USER_DATA_UPDATED_EVENT, refreshUserData);
    return () => {
      cancelled = true;
      window.removeEventListener(USER_DATA_UPDATED_EVENT, refreshUserData);
    };
  }, [userId]);

  async function persistData(nextData, successMessage) {
    try {
      const saved = await saveUserData(nextData);
      setSavedData(saved);
      setSaveError('');
      setStatusMessage(successMessage);
      return true;
    } catch (error) {
      setStatusMessage('');
      setSaveError(error.message);
      return false;
    }
  }

  async function saveIncome(event) {
    event.preventDefault();
    const nextData = {
      ...savedData,
      monthlyIncomeCents: {
        primaryPaycheck: amountToCents(income.primaryPaycheck),
        otherIncome: amountToCents(income.otherIncome),
      },
    };
    await persistData(nextData, 'Income saved.');
  }

  async function saveCategoryBudgets(event) {
    event.preventDefault();
    const nextData = {
      ...savedData,
      categoryBudgetsCents: Object.fromEntries(
        budgetCategories.map((category) => [category, amountToCents(categoryBudgets[category])]),
      ),
    };
    await persistData(nextData, 'Category limits saved.');
  }

  async function saveExpense(event) {
    event.preventDefault();
    const wasEditing = Boolean(editingExpenseId);
    const id = editingExpenseId ?? globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    const expense = {
      id,
      description: expenseDraft.description.trim(),
      amountCents: amountToCents(expenseDraft.amount),
      category: expenseDraft.category,
      date: expenseDraft.date,
    };
    const expenses = editingExpenseId
      ? savedData.expenses.map((item) => item.id === editingExpenseId ? expense : item)
      : [expense, ...savedData.expenses];
    const saved = await persistData(
      { ...savedData, expenses },
      wasEditing ? 'Expense updated.' : 'Expense saved.',
    );
    if (saved) {
      setExpenseDraft(createExpenseDraft());
      setEditingExpenseId(null);
    }
  }

  async function saveRecurringBill(event) {
    event.preventDefault();
    const wasEditing = Boolean(editingBillId);
    const bill = {
      id: editingBillId ?? globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
      name: billDraft.name.trim(),
      amountCents: amountToCents(billDraft.amount),
      category: billDraft.category,
      dueDay: Number(billDraft.dueDay),
    };
    const recurringBills = editingBillId
      ? savedData.recurringBills.map((item) => item.id === editingBillId ? bill : item)
      : [bill, ...savedData.recurringBills];
    const saved = await persistData(
      { ...savedData, recurringBills },
      wasEditing ? 'Recurring bill updated.' : 'Recurring bill saved.',
    );
    if (saved) {
      setBillDraft(createBillDraft());
      setEditingBillId(null);
    }
  }

  function editRecurringBill(bill) {
    setEditingBillId(bill.id);
    setBillDraft({
      name: bill.name,
      amount: centsToAmount(bill.amountCents),
      category: bill.category,
      dueDay: String(bill.dueDay),
    });
    setStatusMessage('');
  }

  function cancelBillEdit() {
    setEditingBillId(null);
    setBillDraft(createBillDraft());
    setStatusMessage('Bill edit canceled.');
  }

  async function deleteRecurringBill(billId) {
    if (!window.confirm('Delete this recurring bill?')) return;

    const saved = await persistData(
      { ...savedData, recurringBills: savedData.recurringBills.filter((bill) => bill.id !== billId) },
      'Recurring bill deleted.',
    );
    if (saved && editingBillId === billId) {
      setEditingBillId(null);
      setBillDraft(createBillDraft());
    }
  }

  function editExpense(expense) {
    setEditingExpenseId(expense.id);
    setExpenseDraft({
      description: expense.description,
      amount: centsToAmount(expense.amountCents),
      category: expense.category,
      date: expense.date,
    });
    setStatusMessage('');
  }

  function cancelExpenseEdit() {
    setEditingExpenseId(null);
    setExpenseDraft(createExpenseDraft());
    setStatusMessage('Edit canceled.');
  }

  async function deleteExpense(expenseId) {
    if (!window.confirm('Delete this expense?')) return;

    const nextData = {
      ...savedData,
      expenses: savedData.expenses.filter((expense) => expense.id !== expenseId),
    };
    if (await persistData(nextData, 'Expense deleted.') && editingExpenseId === expenseId) {
      setEditingExpenseId(null);
      setExpenseDraft(createExpenseDraft());
    }
  }

  if (isLoading) {
    return <main className="page-shell budget-page"><p>Loading your budget...</p></main>;
  }
  if (loadError) {
    return <main className="page-shell budget-page"><p role="alert">Unable to load your budget: {loadError}</p></main>;
  }

  return (
    <main className="page-shell budget-page d-grid gap-3">
      <h2>Build a budget that breathes.</h2>
      <p>Here's your plan.</p>

      <div className="budget-layout">
        <section>
          <h2>Income</h2>
          <form onSubmit={saveIncome}>
            <label htmlFor="paycheck">Primary paycheck</label>
            <input
              id="paycheck"
              name="paycheck"
              type="number"
              min="0"
              step="0.01"
              value={income.primaryPaycheck}
              onChange={(event) => setIncome({ ...income, primaryPaycheck: event.target.value })}
              required
            />
            <label htmlFor="other-income">Other income</label>
            <input
              id="other-income"
              name="other-income"
              type="number"
              min="0"
              step="0.01"
              value={income.otherIncome}
              onChange={(event) => setIncome({ ...income, otherIncome: event.target.value })}
              required
            />
            <button type="submit">Save income</button>
          </form>
        </section>

        <section>
          <h2>Category limits</h2>
          <form onSubmit={saveCategoryBudgets}>
            <div className="category-budget-fields">
              {budgetCategories.map((category) => {
                const fieldId = `budget-${category.toLowerCase()}`;
                return (
                  <div key={category}>
                    <label htmlFor={fieldId}>{category}</label>
                    <input
                      id={fieldId}
                      name={fieldId}
                      type="number"
                      min="0"
                      step="0.01"
                      value={categoryBudgets[category]}
                      onChange={(event) => setCategoryBudgets({
                        ...categoryBudgets,
                        [category]: event.target.value,
                      })}
                      required
                    />
                  </div>
                );
              })}
            </div>
            <button type="submit">Save category limits</button>
          </form>
        </section>

        <section>
          <h2>{editingBillId ? 'Edit recurring bill' : 'Recurring bills'}</h2>
          <p>Track monthly bills and when they are due. Dates past the end of a month fall on its last day.</p>
          <form onSubmit={saveRecurringBill}>
            <label htmlFor="bill-name">Bill name</label>
            <input
              id="bill-name"
              name="bill-name"
              type="text"
              maxLength="80"
              value={billDraft.name}
              onChange={(event) => setBillDraft({ ...billDraft, name: event.target.value })}
              required
            />
            <label htmlFor="bill-category">Category</label>
            <select
              id="bill-category"
              name="bill-category"
              value={billDraft.category}
              onChange={(event) => setBillDraft({ ...billDraft, category: event.target.value })}
            >
              {budgetCategories.map((category) => <option key={category}>{category}</option>)}
            </select>
            <label htmlFor="bill-amount">Monthly amount</label>
            <input
              id="bill-amount"
              name="bill-amount"
              type="number"
              min="0.01"
              step="0.01"
              value={billDraft.amount}
              onChange={(event) => setBillDraft({ ...billDraft, amount: event.target.value })}
              required
            />
            <label htmlFor="bill-due-day">Due day of the month</label>
            <input
              id="bill-due-day"
              name="bill-due-day"
              type="number"
              min="1"
              max="31"
              step="1"
              value={billDraft.dueDay}
              onChange={(event) => setBillDraft({ ...billDraft, dueDay: event.target.value })}
              required
            />
            <div className="expense-form-actions">
              <button type="submit">{editingBillId ? 'Save recurring bill' : 'Add recurring bill'}</button>
              {editingBillId && (
                <button type="button" className="secondary-action" onClick={cancelBillEdit}>Cancel</button>
              )}
            </div>
          </form>
          <div className="recurring-bill-table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Bill</th>
                  <th scope="col">Category</th>
                  <th scope="col">Monthly amount</th>
                  <th scope="col">Due day</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {savedData.recurringBills.length ? savedData.recurringBills.map((bill) => (
                  <tr key={bill.id}>
                    <td>{bill.name}</td>
                    <td>{bill.category}</td>
                    <td>{formatCurrency(bill.amountCents)}</td>
                    <td>{bill.dueDay}</td>
                    <td className="bill-actions">
                      <button
                        type="button"
                        aria-label={`Edit ${bill.name}`}
                        onClick={() => editRecurringBill(bill)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="delete-action"
                        aria-label={`Delete ${bill.name}`}
                        onClick={() => deleteRecurringBill(bill.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="5">No recurring bills added yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2>Expenses</h2>
          <ExpenseForm
            categories={budgetCategories}
            draft={expenseDraft}
            editing={Boolean(editingExpenseId)}
            onDraftChange={(field, value) => setExpenseDraft((draft) => ({ ...draft, [field]: value }))}
            onSubmit={saveExpense}
            onCancel={cancelExpenseEdit}
          />
          <button
            type="button"
            className="export-expenses-action"
            disabled={savedData.expenses.length === 0}
            onClick={() => downloadExpensesCsv(savedData.expenses)}
          >
            Export all expenses (CSV)
          </button>
          <div className="expense-filters">
            <div>
              <label htmlFor="expense-search">Search expenses</label>
              <input
                id="expense-search"
                type="search"
                value={expenseSearch}
                onChange={(event) => setExpenseSearch(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="expense-category-filter">Filter by category</label>
              <select
                id="expense-category-filter"
                value={expenseCategoryFilter}
                onChange={(event) => setExpenseCategoryFilter(event.target.value)}
              >
                <option value="">All categories</option>
                {budgetCategories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </div>
            <p role="status" aria-live="polite">
              Showing {visibleExpenses.length} of {savedData.expenses.length} expenses
            </p>
          </div>
          <div className="expense-table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Description</th>
                  <th scope="col">Category</th>
                  <th scope="col">Date</th>
                  <th scope="col">Amount</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleExpenses.length ? visibleExpenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>{expense.description}</td>
                    <td>{expense.category}</td>
                    <td>{formatExpenseDate(expense.date)}</td>
                    <td>{formatCurrency(expense.amountCents)}</td>
                    <td className="expense-actions">
                      <button type="button" onClick={() => editExpense(expense)}>Edit</button>
                      <button type="button" className="delete-action" onClick={() => deleteExpense(expense.id)}>Delete</button>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="5">
                      {savedData.expenses.length
                        ? 'No expenses match these filters.'
                        : 'No expenses recorded yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {saveError && <p className="save-message" role="alert">Unable to save your changes: {saveError}</p>}
      {statusMessage && <p className="save-message" role="status" aria-live="polite">{statusMessage}</p>}
    </main>
  );
}