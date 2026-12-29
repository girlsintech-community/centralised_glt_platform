export function Spark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={"spark " + className}
      viewBox="0 0 11 13"
      fill="currentColor"
    >
      <path d="M5 0h1v3h1v2h2v1h2v1H9v1H7v2H6v3H5v-3H4V8H2V7H0V6h2V5h2V3h1z" />
    </svg>
  );
}
export function Heart() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 13 12"
      width="18"
      height="16"
      fill="#4a1a67"
    >
      <path d="M2 0h3v1h1v1h1V1h1V0h3v1h1v1h1v4h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v-1H5v-1H4V9H3V8H2V7H1V6H0V2h1V1h1z" />
      <path
        fill="#ff56a5"
        d="M2 1h3v1h1v1h1V2h1V1h3v1h1v4h-1v1h-1v1H9v1H8v1H7v1H6v-1H5V9H4V8H3V7H2V6H1V2h1z"
      />
      <path fill="#fff" d="M2 3h1V2h2v1H3v2H2z" />
    </svg>
  );
}
export function Stickers() {
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 32 30"
        className="love"
        fill="#28134e"
      >
        <path d="M3 0h26v2h2v2h1v16h-2v2h-2v1H15v2h-3v2H9v2H5v-6H3v-1H1v-2H0V4h1V2h2z" />
        <path
          fill="#fff5fc"
          d="M4 2h24v2h2v15h-2v2H14v2h-3v2H8v1H7v-5H4v-2H2V4h2z"
        />
        <svg x="6" y="5" width="20" height="14" viewBox="0 0 18 16">
          <Heart />
        </svg>
      </svg>
      <svg
        className="code"
        aria-hidden="true"
        viewBox="0 0 40 30"
        fill="#28134e"
      >
        <path d="M3 0h34v2h2v2h1v22h-2v2h-2v2H4v-2H2v-2H0V4h1V2h2z" />
        <path fill="#b7ddff" d="M4 2h32v2h2v20h-2v2H4v-2H2V4h2z" />
        <path fill="#edeaff" d="M4 2h32v2h2v18h-2v2H4v-2H2V4h2z" />
        <path d="M11 8h3v3h-3v2H8v2h3v2h3v3h-3v-2H8v-2H5v-4h3v-2h3zM26 8h3v2h3v2h3v4h-3v2h-3v2h-3v-3h3v-2h3v-2h-3v-2h-3zM21 6h3v5h-2v6h-2v5h-3v-5h2v-6h2z" />
      </svg>
    </>
  );
}
