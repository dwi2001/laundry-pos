export function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <section className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-slate-600">{note}</p>
    </section>
  )
}
