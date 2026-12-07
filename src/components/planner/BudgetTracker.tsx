import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useWedding } from '../../context/WeddingContext';
import type { BudgetItem, PaymentStatus } from '../../types/wedding';

function money(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

const PAYMENT_STATUSES: PaymentStatus[] = ['Unpaid', 'Deposit Paid', 'Paid in Full'];

export const BudgetTracker: React.FC = () => {
  const { budgetItems, weddingConfig, saveBudgetItem, deleteBudgetItem, saveWeddingConfig } =
    useWedding();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [targetBudget, setTargetBudget] = useState(5000);
  const [quotedAmount, setQuotedAmount] = useState(5000);
  const [actualCost, setActualCost] = useState(5000);
  const [paidAmount, setPaidAmount] = useState(0);
  const [dueDate, setDueDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Unpaid');
  const [notes, setNotes] = useState('');
  const [showForm, setShowForm] = useState(false);

  const totals = useMemo(() => {
    const sumTarget = budgetItems.reduce((acc, b) => acc + (b.targetBudget || 0), 0);
    const sumActual = budgetItems.reduce((acc, b) => acc + (b.actualCost || 0), 0);
    const sumPaid = budgetItems.reduce((acc, b) => acc + (b.paidAmount || 0), 0);
    const remaining = Math.max(0, sumActual - sumPaid);
    const overallBudget = weddingConfig.targetTotalBudget || sumTarget;
    const variance = overallBudget - sumActual;
    return { sumTarget, sumActual, sumPaid, remaining, overallBudget, variance };
  }, [budgetItems, weddingConfig.targetTotalBudget]);

  const startCreate = () => {
    setEditingId(null);
    setCategory('');
    setVendorName('');
    setTargetBudget(5000);
    setQuotedAmount(5000);
    setActualCost(5000);
    setPaidAmount(0);
    setDueDate('');
    setPaymentStatus('Unpaid');
    setNotes('');
    setShowForm(true);
  };

  const startEdit = (item: BudgetItem) => {
    setEditingId(item.id);
    setCategory(item.category);
    setVendorName(item.vendorName);
    setTargetBudget(item.targetBudget);
    setQuotedAmount(item.quotedAmount);
    setActualCost(item.actualCost);
    setPaidAmount(item.paidAmount);
    setDueDate(item.dueDate || '');
    setPaymentStatus(item.paymentStatus);
    setNotes(item.notes || '');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category.trim() || !vendorName.trim()) return;
    await saveBudgetItem(
      {
        category: category.trim(),
        vendorName: vendorName.trim(),
        targetBudget: Number(targetBudget) || 0,
        quotedAmount: Number(quotedAmount) || 0,
        actualCost: Number(actualCost) || 0,
        paidAmount: Number(paidAmount) || 0,
        dueDate: dueDate.trim(),
        paymentStatus,
        notes: notes.trim(),
      },
      editingId ?? undefined
    );
    setShowForm(false);
    setEditingId(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E3DDD3] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#6B6259]">
            Financial Ledger &amp; Cash Flow
          </p>
          <h2 className="mt-1 font-editorial text-3xl font-medium text-[#241E1A]">
            Budget &amp; Payment Tracker
          </h2>
        </div>

        <button
          type="button"
          onClick={startCreate}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#4A5D46] px-4 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3c4d39] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Budget Line
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B6259]">Overall Target</p>
          <div className="mt-2 flex items-baseline gap-2">
            <input
              type="number"
              aria-label="Overall Target Budget"
              value={weddingConfig.targetTotalBudget}
              onChange={(e) =>
                void saveWeddingConfig({ targetTotalBudget: Number(e.target.value) || 0 })
              }
              className="w-32 border-b border-dashed border-[#E3DDD3] bg-transparent font-mono-num text-2xl font-semibold text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            />
          </div>
          <p className="mt-1 text-xs text-[#6B6259]">
            Line targets sum: <span className="font-mono-num">{money(totals.sumTarget)}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B6259]">Committed Actual</p>
          <p className="mt-2 font-mono-num text-2xl font-semibold text-[#241E1A]">
            {money(totals.sumActual)}
          </p>
          <p className="mt-1 text-xs text-[#6B6259]">
            Paid to date: <span className="font-mono-num">{money(totals.sumPaid)}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B6259]">Remaining Balance</p>
          <p className="mt-2 font-mono-num text-2xl font-semibold text-[#241E1A]">
            {money(totals.remaining)}
          </p>
          <p className="mt-1 text-xs text-[#6B6259]">Across {budgetItems.length} vendors</p>
        </div>

        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B6259]">Budget Variance</p>
          <p
            className={`mt-2 font-mono-num text-2xl font-semibold ${
              totals.variance >= 0 ? 'text-[#3D6B4F]' : 'text-[#A63A32]'
            }`}
          >
            {totals.variance >= 0
              ? `+${money(totals.variance)}`
              : `-${money(Math.abs(totals.variance))}`}
          </p>
          <p className="mt-1 text-xs text-[#6B6259]">
            {totals.variance >= 0 ? 'Under target budget' : 'Over target budget'}
          </p>
        </div>
      </div>

      {/* Add/Edit Line Item Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9]/70 p-6"
        >
          <h3 className="font-editorial text-2xl font-medium text-[#241E1A]">
            {editingId ? 'Edit Budget Item' : 'New Budget & Payment Line'}
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Category *
              </label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g., Florals"
                className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm focus:border-[#4A5D46] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Vendor *
              </label>
              <input
                type="text"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="Vendor name"
                className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm focus:border-[#4A5D46] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Payment Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 font-mono-num text-sm focus:border-[#4A5D46] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Target ($)
              </label>
              <input
                type="number"
                min={0}
                value={targetBudget}
                onChange={(e) => setTargetBudget(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 font-mono-num text-sm focus:border-[#4A5D46] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Quoted ($)
              </label>
              <input
                type="number"
                min={0}
                value={quotedAmount}
                onChange={(e) => setQuotedAmount(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 font-mono-num text-sm focus:border-[#4A5D46] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Actual Cost ($)
              </label>
              <input
                type="number"
                min={0}
                value={actualCost}
                onChange={(e) => setActualCost(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 font-mono-num text-sm focus:border-[#4A5D46] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Paid ($)
              </label>
              <input
                type="number"
                min={0}
                value={paidAmount}
                onChange={(e) => setPaidAmount(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 font-mono-num text-sm focus:border-[#4A5D46] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm focus:border-[#4A5D46] focus:outline-none"
              >
                {PAYMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[40px] rounded-lg border border-[#E3DDD3] bg-white px-4 py-2 text-xs font-medium text-[#241E1A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#4A5D46] px-5 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3c4d39]"
            >
              {editingId ? 'Save Changes' : 'Add to Ledger'}
            </button>
          </div>
        </form>
      )}

      {/* Ledger Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
        <table className="w-full min-w-[920px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E3DDD3] bg-[#F2EFE9]/70 text-xs uppercase tracking-wider text-[#6B6259]">
              <th className="px-4 py-3 font-semibold">Category &amp; Vendor</th>
              <th className="px-4 py-3 text-right font-semibold">Quoted</th>
              <th className="px-4 py-3 text-right font-semibold">Actual Cost</th>
              <th className="px-4 py-3 text-right font-semibold">Paid</th>
              <th className="px-4 py-3 text-right font-semibold">Remaining</th>
              <th className="px-4 py-3 font-semibold">Due Date</th>
              <th className="px-4 py-3 text-right font-semibold">Variance</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3DDD3]">
            {budgetItems.map((item) => {
              const remaining = Math.max(0, item.actualCost - item.paidAmount);
              const variance = item.targetBudget - item.actualCost;
              const isOver = variance < 0;
              return (
                <tr key={item.id} className="hover:bg-[#FAF8F4]">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-[#241E1A]">{item.vendorName}</p>
                    <p className="text-xs text-[#6B6259]">
                      {item.category} · {item.paymentStatus}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-num text-[#6B6259]">
                    {money(item.quotedAmount)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-num font-medium text-[#241E1A]">
                    {money(item.actualCost)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-num text-[#241E1A]">
                    {money(item.paidAmount)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-num font-medium text-[#241E1A]">
                    {money(remaining)}
                  </td>
                  <td className="px-4 py-3.5 font-mono-num text-xs text-[#6B6259]">
                    {item.dueDate || '—'}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-num text-xs font-semibold">
                    <span className={isOver ? 'text-[#A63A32]' : 'text-[#3D6B4F]'}>
                      {isOver
                        ? `Over ${money(Math.abs(variance))}`
                        : `Under ${money(variance)}`}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6259] hover:bg-[#F2EFE9] hover:text-[#241E1A]"
                        aria-label={`Edit ${item.vendorName}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteBudgetItem(item.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6259] hover:bg-[#F2EFE9] hover:text-[#A63A32]"
                        aria-label={`Delete ${item.vendorName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
