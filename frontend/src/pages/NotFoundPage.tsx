import { Link } from "react-router-dom";
import { BowtieCat, OpenBook } from "trazo-stickers";

import { primaryButton } from "@/styles/buttons";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[var(--app-ground)] px-6 py-12 text-center text-[var(--app-text)]">
      <div aria-hidden="true" className="relative mb-6 flex items-center gap-1 text-[clamp(4rem,17vw,6rem)] font-bold leading-none tracking-tight sm:text-9xl">
        <span>4</span>
        <div className="relative grid size-24 place-items-end justify-center sm:size-28">
          <BowtieCat size={76} className="absolute top-0 left-1/2 -translate-x-1/2 -rotate-6" />
          <OpenBook size={68} className="relative" />
        </div>
        <span>4</span>
      </div>
      <h1 className="mobile-page-title text-3xl font-semibold tracking-tight">
        <span className="sr-only">404. </span>Page not found
      </h1>
      <p className="mt-2 max-w-xs text-base leading-relaxed text-[var(--app-muted)]">
        This link doesn&apos;t lead to a page in your notebook.
      </p>
      <Link
        className={primaryButton + " mt-6 inline-flex min-h-11 items-center justify-center px-6"}
        replace
        to="/home"
      >
        Go to homepage
      </Link>
    </main>
  );
}
