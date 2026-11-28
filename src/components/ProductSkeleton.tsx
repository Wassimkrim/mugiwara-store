export default function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[16px] bg-white p-1.5 sm:p-2 animate-pulse"
        >
          <div className="aspect-square w-full rounded-[11px] bg-slate-200" />
          <div className="mt-2 h-2.5 w-3/4 rounded bg-slate-200" />
          <div className="mt-1.5 h-2.5 w-1/2 rounded bg-slate-200" />
        </div>
      ))}
    </div>
  );
}
