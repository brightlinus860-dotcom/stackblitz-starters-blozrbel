'use client';

import { useState } from 'react';
import { formatNaira, formatDate } from '@/lib/utils';
import { ArrowDownCircle, ArrowUpCircle, Clock } from 'lucide-react';

type Wallet = {
  available_balance: number;
  pending_balance: number;
  task_earnings: number;
  ad_earnings: number;
  referral_earnings: number;
};

type Transaction = {
  id: string;
  type: string;
  direction: string;
  amount: number;
  status: string;
  reference: string;
  description: string;
  created_at: string;
};

type Deposit = {
  id: string;
  amount: number;
  status: string;
  internal_reference: string;
  created_at: string;
};

type Withdrawal = {
  id: string;
  amount: number;
  status: string;
  internal_reference: string;
  created_at: string;
};

export default function WalletClient({
  wallet,
  transactions,
  deposits,
  withdrawals,
}: {
  wallet: Wallet | null;
  transactions: Transaction[];
  deposits: Deposit[];
  withdrawals: Withdrawal[];
}) {
  const [tab, setTab] = useState<'overview' | 'transactions' | 'deposits' | 'withdrawals'>('overview');

  const available = wallet?.available_balance ?? 0;
  const pending = wallet?.pending_balance ?? 0;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Wallet</h1>

      {/* Balance card */}
      <div className="rounded-2xl bg-gradient-to-br from-green-600 to-green-700 p-5 text-white shadow-lg">
        <p className="text-sm text-green-100">Available Balance</p>
        <p className="mt-1 text-3xl font-bold">{formatNaira(available)}</p>
        <p className="mt-3 text-sm text-green-200">Pending: {formatNaira(pending)}</p>
      </div>

      {/* Earnings breakdown */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Task Earnings</p>
          <p className="font-bold text-gray-900">{formatNaira(wallet?.task_earnings ?? 0)}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Ad Earnings</p>
          <p className="font-bold text-gray-900">{formatNaira(wallet?.ad_earnings ?? 0)}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Referral Earnings</p>
          <p className="font-bold text-gray-900">{formatNaira(wallet?.referral_earnings ?? 0)}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-gray-200">
        {([
          ['overview', 'Overview'],
          ['transactions', 'Transactions'],
          ['deposits', 'Deposits'],
          ['withdrawals', 'Withdrawals'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition ${
              tab === key
                ? 'border-green-600 text-green-700'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'overview' && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-700">Recent Transactions</h2>
          {transactions.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">No transactions yet</p>
          ) : (
            <div className="space-y-2">
              {transactions.slice(0, 10).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3">
                  <div className="flex items-center gap-3">
                    {tx.direction === 'credit' ? (
                      <ArrowDownCircle className="h-5 w-5 text-green-600" />
                    ) : (
                      <ArrowUpCircle className="h-5 w-5 text-red-500" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-gray-900">{tx.description}</p>
                      <p className="text-xs text-gray-400">{formatDate(tx.created_at)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-bold ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                      {tx.direction === 'credit' ? '+' : '-'}{formatNaira(tx.amount)}
                    </p>
                    <p className="text-xs capitalize text-gray-400">{tx.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'transactions' && (
        <div className="space-y-2">
          {transactions.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">No transactions yet</p>
          ) : (
            transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3">
                <div className="flex items-center gap-3">
                  {tx.direction === 'credit' ? (
                    <ArrowDownCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <ArrowUpCircle className="h-5 w-5 text-red-500" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-gray-900">{tx.description}</p>
                    <p className="text-xs text-gray-400">{formatDate(tx.created_at)} · {tx.type}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-bold ${tx.direction === 'credit' ? 'text-green-600' : 'text-red-500'}`}>
                    {tx.direction === 'credit' ? '+' : '-'}{formatNaira(tx.amount)}
                  </p>
                  <p className="text-xs capitalize text-gray-400">{tx.status}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'deposits' && (
        <div className="space-y-2">
          {deposits.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">No deposits yet</p>
          ) : (
            deposits.map((dep) => (
              <div key={dep.id} className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3">
                <div className="flex items-center gap-3">
                  <ArrowDownCircle className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">Deposit</p>
                    <p className="text-xs text-gray-400">{formatDate(dep.created_at)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-green-600">{formatNaira(dep.amount)}</p>
                  <p className="text-xs capitalize text-gray-400">{dep.status}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'withdrawals' && (
        <div className="space-y-2">
          {withdrawals.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">No withdrawals yet</p>
          ) : (
            withdrawals.map((wd) => (
              <div key={wd.id} className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3">
                <div className="flex items-center gap-3">
                  <ArrowUpCircle className="h-5 w-5 text-red-500" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">Withdrawal</p>
                    <p className="text-xs text-gray-400">{formatDate(wd.created_at)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-red-500">{formatNaira(wd.amount)}</p>
                  <p className="text-xs capitalize text-gray-400">{wd.status}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
