import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { BookStack, OpenBook, PaperPlane, SpiralNotebook, YellowPencil } from "trazo-stickers";


interface AuthLayoutProps {
  title: string;
  children: ReactNode;
  mode?: "login" | "signup" | "verify";
}

const AuthLayout = ({ title, children, mode = "verify" }: AuthLayoutProps) => {
  const registration = mode === "signup";
  return (
    <main className="relative isolate grid min-h-svh overflow-x-clip bg-[var(--app-ground)] text-[var(--app-text)] [--auth-control-height:2.75rem]">
      {registration ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-5 right-5 hidden w-[47%] overflow-hidden rounded-3xl bg-[#dff4e9] lg:block">
          <div className="absolute inset-0 bg-[radial-gradient(#94bfad_1px,transparent_1px)] bg-size-[22px_22px] opacity-50" />
          <PaperPlane className="absolute top-[7%] right-[8%] size-[22%]" rotate={12} />
          <OpenBook className="absolute top-1/2 left-1/2 size-[76%] -translate-1/2" rotate={-9} />
          <YellowPencil className="absolute right-[6%] bottom-[10%] size-[31%]" rotate={9} />
        </div>
      ) : (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block">
          <BookStack className="absolute top-[16%] -left-[3%] w-[25vw] h-auto max-w-88" rotate={-12} />
          <YellowPencil className="absolute top-[49%] -right-[3%] w-[24vw] h-auto max-w-80" rotate={16} />
        </div>
      )}

      <section aria-labelledby="auth-heading" className={`relative grid min-w-0 place-items-center pl-[max(var(--mobile-gutter,1.25rem),env(safe-area-inset-left))] pr-[max(var(--mobile-gutter,1.25rem),env(safe-area-inset-right))] pt-[max(.75rem,env(safe-area-inset-top))] pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-10 [@media(max-height:430px)]:pt-[max(.25rem,env(safe-area-inset-top))] [@media(max-height:430px)]:pb-[max(.25rem,env(safe-area-inset-bottom))] ${registration ? "lg:w-1/2" : ""}`}>
        <div className={`w-full min-w-0 ${mode === "verify" ? "max-w-[28rem]" : "max-w-[400px]"}`}>
          <Link className="mx-auto flex w-fit items-center gap-2 rounded-xl text-sm font-bold tracking-tight max-lg:bg-[var(--app-focus-soft)] max-lg:py-1 max-lg:pr-3 max-lg:pl-1.5" to="/">
            <SpiralNotebook aria-hidden="true" className="[@media(max-height:430px)]:size-6" size={34} rotate={-6} /> Not-lify
          </Link>
          <div className="mt-2 mb-4 text-center [@media(max-height:430px)]:my-1">
            <h1 id="auth-heading" className="text-[clamp(1.35rem,5vw,2.2rem)] leading-tight font-semibold tracking-tight">{title}</h1>
            {mode !== "verify" && (
              <p className="mt-1 text-sm leading-5 [@media(max-height:430px)]:sr-only text-[var(--app-muted)]">
                {registration ? "We’ll send you a code to create your notebook." : "Sign in to open your notebook."}
              </p>
            )}
          </div>
          {children}
        </div>
      </section>
    </main>
  );
};

export default AuthLayout;
