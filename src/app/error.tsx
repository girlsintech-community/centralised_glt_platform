"use client";
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <div className="panel stack">
      <h1>Something went wrong</h1>
      <p role="alert">
        We couldn’t load this page. Check your connection and try again.
      </p>
      <button className="btn" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
