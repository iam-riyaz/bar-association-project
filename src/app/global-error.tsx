"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#F3F5F8] px-4 text-[#202631] antialiased">
        <div className="w-full max-w-md rounded-xl border border-[#E2E7EE] bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold tracking-tight text-[#202631]">
            Application Error
          </h1>
          <p className="mt-2 text-sm text-[#697586]">
            A critical application error occurred. Please retry or contact the system
            administrator.
          </p>
          {error.digest ? (
            <p className="mt-3 font-mono text-xs text-[#697586]">Reference ID: {error.digest}</p>
          ) : null}
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 h-9 rounded-lg bg-[#3979D5] px-4 text-xs font-semibold text-white transition hover:bg-[#2D67BC] cursor-pointer"
          >
            Reload Application
          </button>
        </div>
      </body>
    </html>
  );
}
