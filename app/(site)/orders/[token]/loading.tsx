export default function OrderLoading() {
  return (
    <main className="mx-auto max-w-5xl animate-pulse px-5 py-10 md:px-8 md:py-14">
      <div className="flex items-center justify-between gap-4">
        <div className="h-8 w-28 rounded-full bg-deep/8" />
        <div className="h-8 w-44 rounded-full bg-deep/8" />
      </div>

      <div className="mt-6 rounded-3xl border border-deep/8 bg-ivory p-6 sm:p-8">
        <div className="h-6 w-28 rounded-full bg-deep/8" />
        <div className="mt-4 h-10 w-64 rounded-lg bg-deep/10" />
        <div className="mt-3 h-4 w-80 max-w-full rounded bg-deep/8" />
        <div className="mt-7 grid grid-cols-4 gap-4 border-t border-deep/8 pt-7">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <div className="size-8 rounded-full bg-deep/10" />
              <div className="h-3 w-16 rounded bg-deep/8" />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
        <div className="h-72 rounded-3xl border border-deep/8 bg-ivory p-6" />
        <div className="space-y-5">
          <div className="h-52 rounded-3xl border border-deep/8 bg-ivory p-6" />
          <div className="h-36 rounded-3xl border border-deep/8 bg-ivory p-6" />
        </div>
      </div>
    </main>
  );
}
