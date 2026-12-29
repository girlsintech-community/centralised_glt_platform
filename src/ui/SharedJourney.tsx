import { db } from "@/server/session";
export async function SharedJourney({ handle }: { handle: string }) {
  const { data, error } = await (await db()).rpc("shared_journey", { handle });
  if (error) throw Error("Journey unavailable");
  if (!data?.length) return null;
  return (
    <section className="stack">
      <h2>My Journey</h2>
      {data.map((item: { kind: string; month: string }, i: number) => (
        <p key={i}>
          {item.month} · {item.kind}
        </p>
      ))}
    </section>
  );
}
