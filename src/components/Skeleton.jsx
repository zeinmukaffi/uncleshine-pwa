export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`}
    />
  );
}

export function OrderCardSkeleton({ count = 3 }) {
  return (
    <div className="grid gap-3" aria-label="Memuat daftar order">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <div className="flex items-start justify-between gap-3">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <Skeleton className="mt-2.5 h-3.5 w-32" />
          <Skeleton className="mt-2 h-4 w-56" />
          <div className="mt-4 flex justify-end">
            <Skeleton className="h-10 w-28 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function GalleryCardSkeleton({ count = 2 }) {
  return (
    <div className="grid gap-4" aria-label="Memuat galeri">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-5 w-52" />
              <Skeleton className="h-3.5 w-40" />
            </div>
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Skeleton className="aspect-[4/5] w-full rounded-lg" />
            <Skeleton className="aspect-[4/5] w-full rounded-lg" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Skeleton className="h-10 w-28 rounded-lg" />
            <Skeleton className="h-10 w-28 rounded-lg" />
            <Skeleton className="h-10 w-28 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MetricGridSkeleton() {
  return (
    <div className="grid gap-5" aria-label="Memuat metrik dashboard">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-3 h-8 w-16" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="mt-3 h-7 w-14" />
          </div>
        ))}
      </div>
      <Skeleton className="h-36 w-full rounded-xl" />
    </div>
  );
}
