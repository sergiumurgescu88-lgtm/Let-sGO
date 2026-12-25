export type SkeletonVariant = 'trading' | 'analytics' | 'commercial' | 'chat' | 'default';

interface TabSkeletonProps {
  variant?: SkeletonVariant;
}

function PulseBar({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-slate-200/85 dark:bg-slate-800/80 ${className}`}
    />
  );
}

export default function TabSkeleton({ variant = 'default' }: TabSkeletonProps) {
  if (variant === 'chat') {
    return (
      <div
        role="status"
        aria-label="Se încarcă conversația"
        className="flex min-h-[calc(100dvh-136px)] flex-col justify-between p-4"
      >
        <div className="space-y-3">
          <PulseBar className="h-14 w-3/4 rounded-2xl" />
          <PulseBar className="ml-auto h-12 w-2/3 rounded-2xl" />
          <PulseBar className="h-16 w-4/5 rounded-2xl" />
          <PulseBar className="ml-auto h-12 w-1/2 rounded-2xl" />
        </div>
        <PulseBar className="mt-6 h-12 w-full rounded-2xl" />
      </div>
    );
  }

  if (variant === 'trading') {
    return (
      <div
        role="status"
        aria-label="Se încarcă modulul de trading"
        className="mx-auto max-w-7xl space-y-4 p-4 pb-36 md:p-8"
      >
        <PulseBar className="h-[240px] w-full rounded-2xl md:h-[340px]" />
        <div className="grid grid-cols-2 gap-3">
          <PulseBar className="h-11 w-full rounded-xl" />
          <PulseBar className="h-11 w-full rounded-xl" />
        </div>
        <PulseBar className="h-44 w-full rounded-2xl" />
        <div className="grid grid-cols-2 gap-3 md:hidden">
          <PulseBar className="h-14 w-full rounded-2xl" />
          <PulseBar className="h-14 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (variant === 'analytics') {
    return (
      <div
        role="status"
        aria-label="Se încarcă analiza"
        className="mx-auto max-w-7xl space-y-4 p-4 pb-28 md:p-8"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <PulseBar className="h-24 w-full rounded-2xl" />
          <PulseBar className="h-24 w-full rounded-2xl" />
          <PulseBar className="h-24 w-full rounded-2xl" />
          <PulseBar className="h-24 w-full rounded-2xl" />
        </div>
        <PulseBar className="h-[240px] w-full rounded-2xl" />
        <PulseBar className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  if (variant === 'commercial') {
    return (
      <div
        role="status"
        aria-label="Se încarcă secțiunea"
        className="mx-auto max-w-7xl space-y-4 p-4 pb-28 md:p-8"
      >
        <PulseBar className="h-48 w-full rounded-2xl" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <PulseBar className="h-36 w-full rounded-2xl" />
          <PulseBar className="h-36 w-full rounded-2xl" />
          <PulseBar className="h-36 w-full rounded-2xl" />
          <PulseBar className="h-36 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Se încarcă pagina"
      className="mx-auto max-w-7xl space-y-4 p-4 pb-28 md:p-8"
    >
      <PulseBar className="h-8 w-56 rounded-xl" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        <PulseBar className="h-24 w-full rounded-2xl" />
        <PulseBar className="h-24 w-full rounded-2xl" />
        <PulseBar className="h-24 w-full rounded-2xl" />
        <PulseBar className="h-24 w-full rounded-2xl" />
      </div>
      <PulseBar className="h-60 w-full rounded-2xl" />
    </div>
  );
}
