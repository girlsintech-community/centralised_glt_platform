export function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="backdrop">
      <section className="panel stack">
        <h1>{title}</h1>
        {children}
      </section>
    </div>
  );
}
