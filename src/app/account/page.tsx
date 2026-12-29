import { current } from "@/server/session";
import { redirect } from "next/navigation";
import { signOut } from "@/server/auth";
import { requestDeletion } from "@/server/actions";
import { Panel } from "@/ui/Panel";
import { Mfa } from "@/ui/Mfa";
import Link from "next/link";
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await current();
  if (!s) redirect("/login");
  const { access, client } = s;
  return (
    <Panel title="Your account">
      {(await searchParams).error && (
        <p className="error">Could not complete your request.</p>
      )}
      {!access.active ? (
        <p>This account is restricted. Contact the community team for help.</p>
      ) : (
        <>
          <Link href={access.complete ? "/home" : "/onboarding"}>
            {access.complete ? "Member home" : "Complete onboarding"}
          </Link>
          <h2>Admin verification</h2>
          {access.mfa ? (
            <p>Two-factor check complete.</p>
          ) : (
            <>
              <p>
                Use an authenticator app before accessing admin tools. Keep your
                setup secret private and backed up securely.
              </p>
              <Mfa
                factor={(await client.auth.mfa.listFactors()).data?.totp[0]?.id}
              />
            </>
          )}
        </>
      )}
      <h2>Sessions</h2>
      <form action={signOut} className="pair">
        <button className="btn">Log out</button>
        <button className="btn secondary" name="all" value="1">
          Log out everywhere
        </button>
      </form>
      {access.active && (
        <details>
          <summary className="danger">Request account deletion</summary>
          <p>
            This immediately restricts your account and hides your profile
            pending manual review. Type DELETE to confirm.
          </p>
          <form action={requestDeletion} className="stack mt-4">
            <label>
              Confirmation
              <input name="confirm" required pattern="DELETE" />
            </label>
            <button className="btn">Request deletion</button>
          </form>
        </details>
      )}
    </Panel>
  );
}
