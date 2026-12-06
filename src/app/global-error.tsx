"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html>
      <body className="bg-slate-50 font-sans">
        <div className="flex items-center justify-center min-h-screen p-8">
          <div className="max-w-md text-center">
            <h2 className="text-lg font-semibold text-slate-800 mb-2">Application error</h2>
            <p className="text-sm text-slate-500 mb-4 font-mono bg-slate-100 rounded p-3">{error.message}</p>
            <button onClick={reset} className="px-5 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold">
              Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
