import Link from "next/link";
import { ArrowLeft, BookOpen, House, Settings } from "lucide-react";

const link =
  "inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--color-primary)] hover:underline underline-offset-4";

export function SectionNav({ page }: { page: "history" | "detail" | "settings" }) {
  const backToHistory = page === "detail";
  const next = {
    settings: { href: "/history", label: "History", Icon: BookOpen },
    history: { href: "/settings", label: "Settings", Icon: Settings },
    detail: { href: "/", label: "Home", Icon: House },
  }[page];
  return (
    <nav
      aria-label="Walk Instead"
      className="flex flex-wrap items-center justify-between gap-1 px-3 pt-[max(0.75rem,var(--safe-top))] pb-2"
    >
      <Link prefetch={false} href={backToHistory ? "/history" : "/"} className={link}>
        <ArrowLeft aria-hidden size={18} />
        {backToHistory ? "History" : "Home"}
      </Link>
      <Link prefetch={false} href={next.href} className={link}>
        <next.Icon aria-hidden size={17} />
        {next.label}
      </Link>
    </nav>
  );
}
