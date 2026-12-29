import Link from "next/link";
export default function Missing() {
  return (
    <div className="panel stack">
      <h1>Page unavailable</h1>
      <p>This page is private or could not be found.</p>
      <Link href="/">Go home</Link>
    </div>
  );
}
