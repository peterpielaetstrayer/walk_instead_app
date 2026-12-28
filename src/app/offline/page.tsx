import Link from "next/link";
import { AppIconMark } from "@/components/Illustration";

export default function OfflinePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <AppIconMark size={64} />
      <h1 className="editorial-heading mt-6 text-3xl">You’re offline.</h1>
      <p className="mt-3 max-w-sm text-base leading-relaxed text-[var(--color-text-secondary)]">
        This page needs a connection. You can still start or resume a walk from home.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex min-h-12 w-full max-w-xs items-center justify-center rounded-full bg-[var(--color-primary)] px-5 py-3 font-semibold text-white hover:bg-[var(--color-primary-hover)]"
      >
        Return home
      </Link>
    </main>
  );
}
