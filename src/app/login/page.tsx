import { Auth } from "@/ui/Auth";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  const p = await searchParams;
  return (
    <>
      {p.error && (
        <p className="notice" role="alert">
          Sign-in could not be completed. Try again in the same browser.
        </p>
      )}
      {p.reset && (
        <p role="status" className="notice">
          Password updated. Please log in again.
        </p>
      )}
      <Auth intent="login" />
    </>
  );
}
