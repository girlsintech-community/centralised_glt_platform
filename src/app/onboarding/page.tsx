import { member } from "@/server/session";
import { ProfileEditor } from "@/ui/ProfileEditor";
import { Panel } from "@/ui/Panel";
import { redirect } from "next/navigation";
export default async function Onboarding() {
  if ((await member(false)).access.complete) redirect("/home");
  return (
    <Panel title="Let’s get to know you">
      <ProfileEditor />
    </Panel>
  );
}
