import React from 'react';
import { Landmark, Plane, Home, Utensils, Compass, TrendingUp } from 'lucide-react';
import { EstimatedBudget } from '../types';

interface FinancialCostLedgerProps {
  budget: EstimatedBudget;
  budgetTier: 'Low' | 'Medium' | 'High';
}

export function FinancialCostLedger({ budget, budgetTier }: FinancialCostLedgerProps) {
  // Safe helper to format amounts
  const formatCost = (val: number | undefined) => {
    return typeof val === 'number' ? `$${val.toLocaleString()}` : '$0';
  };

  return (
    <div className="rounded-[2rem] border border-slate-100 bg-white p-8 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600 border border-emerald-100">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800">Financial Cost Ledger</h3>
            <p className="text-xs text-slate-400 font-medium">Estimated expenses based on travel tier</p>
          </div>
        </div>
        <span className={`rounded-full px-3 py-1 text-[10px] font-bold tracking-wider uppercase border ${
          budgetTier === 'High' 
            ? 'border-indigo-100 bg-indigo-50 text-indigo-700'
            : budgetTier === 'Medium'
            ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
            : 'border-amber-100 bg-amber-50 text-amber-700'
        }`}>
          {budgetTier === 'High' ? 'Premium Luxury' : `${budgetTier} Budget`}
        </span>
      </div>

      <div className="space-y-3 font-sans">
        {/* Flights */}
        <div className="flex items-center justify-between rounded-2xl bg-slate-50/50 p-3 border border-slate-100">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-50 p-2 text-indigo-600 border border-indigo-100">
              <Plane className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-700">Logistics & Flights</p>
              <p className="text-[10px] text-slate-400">Estimated round-trip</p>
            </div>
          </div>
          <p className="text-sm font-bold text-slate-800">{formatCost(budget.flights)}</p>
        </div>

        {/* Accommodation */}
        <div className="flex items-center justify-between rounded-2xl bg-slate-50/50 p-3 border border-slate-100">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-50 p-2 text-amber-600 border border-amber-100">
              <Home className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-700">Lodging & Hotels</p>
              <p className="text-[10px] text-slate-400">Estimated stay charges</p>
            </div>
          </div>
          <p className="text-sm font-bold text-slate-800">{formatCost(budget.accommodation)}</p>
        </div>

        {/* Food */}
        <div className="flex items-center justify-between rounded-2xl bg-slate-50/50 p-3 border border-slate-100">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-rose-50 p-2 text-rose-600 border border-rose-100">
              <Utensils className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-700">Culinary & Dining</p>
              <p className="text-[10px] text-slate-400">Daily foods & beverages</p>
            </div>
          </div>
          <p className="text-sm font-bold text-slate-800">{formatCost(budget.food)}</p>
        </div>

        {/* Activities */}
        <div className="flex items-center justify-between rounded-2xl bg-slate-50/50 p-3 border border-slate-100">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-teal-50 p-2 text-teal-600 border border-teal-100">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-700">Activities & Sightseeing</p>
              <p className="text-[10px] text-slate-400">Admission fees & tour events</p>
            </div>
          </div>
          <p className="text-sm font-bold text-slate-800">{formatCost(budget.activities)}</p>
        </div>

        {/* Total Cost */}
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 px-1">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Estimated Grand Total</p>
          </div>
          <p className="text-xl font-black text-emerald-600">{formatCost(budget.total)}</p>
        </div>
      </div>
    </div>
  );
}
