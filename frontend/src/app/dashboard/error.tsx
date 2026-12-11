"use client";

import React from "react";

export default function DashboardErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto my-8 max-w-lg rounded-xl border border-border bg-surface p-6 text-ink">
      <h2 className="text-sm font-semibold text-ink">
        Unable to load this view
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-muted">
        {error.message || "Reload the page to refresh the latest bundle."}
      </p>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
        >
          Reload Page
        </button>
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md border border-border bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-subtle"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
