import Link from "next/link";
import { LogoMark } from "@/components/icons";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <LogoMark size={36} />
      <p className="mt-6 text-sm font-medium text-brand">404</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg">We couldn’t find that page</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">The link may be out of date, or the page has moved.</p>
      <Link
        href="/dashboard"
        className="mt-6 inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-fg hover:bg-brand-hover"
      >
        Go to dashboard
      </Link>
    </main>
  );
}
