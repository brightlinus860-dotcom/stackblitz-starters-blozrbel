'use client';

import { formatNaira, formatDate } from '@/lib/utils';
import { TrendingUp, Clock, CheckCircle } from 'lucide-react';

type Product = {
  id: string;
  name: string;
  description: string;
  min_investment: number;
  return_rate: number;
  duration_days: number;
};

type Investment = {
  id: string;
  amount: number;
  expected_return: number;
  status: string;
  invested_at: string;
  matures_at: string;
  investment_products: { name: string } | null;
};

export default function InvestmentsClient({ products, investments }: { products: Product[]; investments: Investment[] }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Investments</h1>
        <p className="mt-1 text-sm text-gray-500">Grow your money with Gold Pay investment products.</p>
      </div>

      {/* My investments */}
      {investments.length > 0 && (
        <div>
          <h2 className="mb-3 text-sm font-semibold text-gray-700">My Investments</h2>
          <div className="space-y-3">
            {investments.map((inv) => {
              const matured = new Date(inv.matures_at) < new Date();
              return (
                <div key={inv.id} className="rounded-xl border border-gray-200 bg-white p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-900">{inv.investment_products?.name ?? 'Investment'}</h3>
                      <p className="mt-1 text-xs text-gray-400">Invested: {formatDate(inv.invested_at)}</p>
                      <p className="text-xs text-gray-400">Matures: {formatDate(inv.matures_at)}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                      inv.status === 'matured' || matured ? 'bg-green-100 text-green-700' :
                      inv.status === 'active' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {inv.status === 'matured' || matured ? 'matured' : inv.status}
                    </span>
                  </div>
                  <div className="mt-3 flex gap-6 text-sm">
                    <div>
                      <p className="text-xs text-gray-400">Invested</p>
                      <p className="font-semibold text-gray-900">{formatNaira(inv.amount)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400">Expected Return</p>
                      <p className="font-semibold text-green-600">{formatNaira(inv.expected_return)}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Available products */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-gray-700">Investment Products</h2>
        {products.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">No investment products available yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {products.map((product) => (
              <div key={product.id} className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
                    <TrendingUp className="h-5 w-5 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">{product.name}</h3>
                </div>
                <p className="mt-2 text-sm text-gray-500">{product.description}</p>
                <div className="mt-3 space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Min. Investment</span>
                    <span className="font-medium text-gray-900">{formatNaira(product.min_investment)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Return Rate</span>
                    <span className="font-medium text-green-600">{product.return_rate}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Duration</span>
                    <span className="font-medium text-gray-900">{product.duration_days} days</span>
                  </div>
                </div>
                <p className="mt-3 text-xs text-gray-400">
                  Investment requires verified payment. Available after Flutterwave configuration.
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
