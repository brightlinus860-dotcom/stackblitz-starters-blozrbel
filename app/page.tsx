'use client';

import Link from 'next/link';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-amber-50 to-white px-4 py-8">
      <div className="w-full max-w-sm text-center">
        <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-yellow-600 text-3xl font-bold text-white shadow-lg shadow-amber-500/30">
          G
        </div>
        <h1 className="text-3xl font-bold text-gray-900">Gold Pay</h1>
        <p className="mt-2 text-gray-500">Secure digital payments, simplified.</p>

        <div className="mt-8 space-y-3">
          <Link
            href="/login"
            className="block w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-600 py-3 font-semibold text-white shadow-lg shadow-amber-500/30 transition hover:from-amber-600 hover:to-yellow-700"
          >
            Sign In
          </Link>
          <Link
            href="/signup"
            className="block w-full rounded-xl border border-amber-200 bg-white py-3 font-semibold text-amber-600 transition hover:bg-amber-50"
          >
            Create Account
          </Link>
        </div>
      </div>
    </main>
  );
}
