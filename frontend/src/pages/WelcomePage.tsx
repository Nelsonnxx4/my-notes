import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookStack,
  OpenBook,
  SchoolBackpack,
  SpiralNotebook,
  YellowPencil,
} from "trazo-stickers";
import { ArrowRight } from "lucide-react";
import { useCreateFolder } from "@/hooks/useFolder";
import { useAuth } from "@/contexts/AuthContext";
import { primaryButton } from "@/styles/buttons";

export function WelcomeTour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [useCase, setUseCase] = useState("Life");
  const [name, setName] = useState("");
  const create = useCreateFolder();
  const { user } = useAuth();
  function finish() {
    if (user) localStorage.setItem("app:welcomed:" + user.id, "true");
    onClose();
  }
  const suggestions: Record<string, string> = {
    Life: "Personal notebook",
    School: "Class notebook",
    Work: "Work notebook",
  };
  return (
    <div className="relative grid overflow-hidden bg-[var(--app-surface)] sm:grid-cols-[.85fr_1.15fr]">
      <div
        aria-hidden="true"
        className="relative isolate grid min-h-32 place-items-center overflow-hidden bg-[#d3eddf] sm:min-h-96"
      >
        <span className="absolute -top-12 -left-12 size-36 rounded-full bg-[#f8c86b]" />
        <span className="absolute -right-12 -bottom-14 size-44 rotate-12 rounded-3xl bg-emerald-400" />
        {step === 2 ? (
          <SpiralNotebook className="relative size-24 sm:size-40" rotate={-9} />
        ) : (
          <BookStack className="relative size-28 sm:size-44" rotate={-8} />
        )}
        <YellowPencil
          className="absolute right-5 bottom-4 size-14 sm:size-20"
          rotate={14}
        />
      </div>
      <div className="flex flex-col items-start p-5 sm:p-8">
        <div className="mb-6 flex w-full items-center justify-between">
          <span
            aria-label={"Step " + (step + 1) + " of 3"}
            role="img"
            className="flex gap-1"
          >
            {[0, 1, 2].map((n) => (
              <span
                key={n}
                className={
                  "h-1 w-5 rounded " +
                  (n <= step ? "bg-primary" : "bg-[var(--app-control)]")
                }
              />
            ))}
          </span>
          <button
            onClick={finish}
            disabled={create.isPending}
            className="min-h-10 px-2 text-sm text-[var(--app-muted)]"
          >
            Skip
          </button>
        </div>
        {step === 0 && (
          <>
            <h1 className="text-3xl font-semibold tracking-tight">
              Welcome to Not-lify
            </h1>
            <p className="mt-3 mb-7 text-sm text-[var(--app-muted)]">
              Give your notes, sketches and tasks a place of their own.
            </p>
            <button
              className={
                primaryButton + " mt-auto flex min-h-11 items-center gap-2 px-5"
              }
              onClick={() => setStep(1)}
            >
              Continue <ArrowRight size={16} />
            </button>
          </>
        )}
        {step === 1 && (
          <>
            <h2 className="text-2xl font-semibold tracking-tight">
              What will you use your notebook for?
            </h2>
            <div className="mt-5 grid w-full gap-2">
              {[
                { name: "Life", icon: OpenBook },
                { name: "Work", icon: SpiralNotebook },
                { name: "School", icon: SchoolBackpack },
              ].map(({ name: choice, icon: Icon }) => (
                <button
                  key={choice}
                  onClick={() => {
                    setUseCase(choice);
                    setStep(2);
                  }}
                  className="flex min-h-12 items-center gap-3 rounded-lg border border-[var(--app-border)] px-3 text-left hover:bg-[var(--app-raised)]"
                >
                  <Icon size={26} />
                  {choice}
                  <ArrowRight className="ml-auto" size={15} />
                </button>
              ))}
            </div>
          </>
        )}
        {step === 2 && (
          <form
            className="w-full"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim() && !create.isPending)
                create.mutate(name.trim(), { onSuccess: finish });
            }}
          >
            <h2 className="text-2xl font-semibold tracking-tight">
              Create your first notebook
            </h2>
            <p className="my-3 text-sm text-[var(--app-muted)]">
              A notebook is a folder for related notes. You’ll find it in
              Folders.
            </p>
            <label className="block text-sm font-medium">
              Notebook title
              <input
                value={name}
                maxLength={100}
                onChange={(e) => setName(e.target.value)}
                placeholder={suggestions[useCase]}
                className="mt-2 block min-h-11 w-full rounded-lg border border-[var(--app-control)] px-3"
              />
            </label>
            {create.isError && (
              <p
                role="alert"
                className="mt-2 text-sm text-[var(--app-negative)]"
              >
                Could not create this notebook. Try another name or retry.
              </p>
            )}
            <button
              disabled={!name.trim() || create.isPending}
              className={primaryButton + " mt-4 min-h-11 px-4 text-sm"}
            >
              {create.isPending ? "Creating…" : "Create notebook"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function WelcomePage() {
  const navigate = useNavigate();
  return (
    <main className="grid min-h-dvh place-items-center px-4 pt-20 pb-24">
      <section className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--app-border)]">
        <WelcomeTour onClose={() => navigate("/home", { replace: true })} />
      </section>
    </main>
  );
}
