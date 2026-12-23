import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookStack,
  OpenBook,
  SchoolBackpack,
  SpiralNotebook,
  YellowPencil,
} from "trazo-stickers";
import ForwardArrow from "@/components/ForwardArrow";
import { useCreateFolder } from "@/hooks/useFolder";
import { useAuth } from "@/contexts/AuthContext";
import { primaryButton } from "@/styles/buttons";

export const WelcomeTour = ({ onClose }: { onClose: () => void }) => {
  const [step, setStep] = useState(0);
  const [useCase, setUseCase] = useState("Life");
  const [name, setName] = useState("");
  const create = useCreateFolder();
  const { user } = useAuth();
  const finish = () => {
    if (user) localStorage.setItem("app:welcomed:" + user.id, "true");
    onClose();
  };
  const suggestions: Record<string, string> = {
    Life: "Personal notebook",
    School: "Class notebook",
    Work: "Work notebook",
  };
  if (step === 0) {
    return (
      <div className="grid overflow-hidden bg-ink text-paper sm:grid-cols-[.82fr_1.18fr]">
        <div aria-hidden="true" className="grid h-[clamp(4.5rem,23vw,8rem)] grid-cols-3 gap-3 overflow-hidden bg-[#faf8ef] sm:h-auto sm:min-h-96 sm:grid-cols-2 sm:grid-rows-2 sm:gap-5">
          <span className="rounded-br-[75%] bg-[#9fd54e]" />
          <span className="rounded-bl-[75%] bg-[#797ee9]" />
          <span className="grid place-items-center rounded-t-full bg-[#f6bece]">
            <SpiralNotebook className="w-3/4 max-w-32" rotate={-12} />
          </span>
          <span className="hidden rounded-tl-[75%] bg-[#f5bd40] sm:block" />
        </div>
        <div className="relative flex min-h-48 flex-col items-center justify-center px-4 py-10 sm:min-h-64 sm:py-14 text-center sm:px-10">
          <button onClick={finish} className="absolute top-1 right-2 min-h-11 px-3 text-sm text-zinc-300 hover:underline">Skip</button>
          <h2 className="text-sm font-semibold tracking-wide text-zinc-300">Welcome to Not-lify</h2>
          <p className="my-6 max-w-[13em] text-[clamp(1.375rem,5vw,2.6rem)] leading-tight font-semibold tracking-tight">A notebook for your ideas, sketches and plans.</p>
          <button className={primaryButton + " min-h-11 w-full max-w-48 px-6"} onClick={() => setStep(1)}>Continue</button>
        </div>
      </div>
    );
  }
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
                  <ForwardArrow className="ml-auto" size={15} />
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
};

const WelcomePage = () => {
  const navigate = useNavigate();
  return (
    <main className="mobile-workspace-page grid min-h-dvh place-items-center px-4 pt-20 pb-24">
      <section className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--app-border)]">
        <WelcomeTour onClose={() => navigate("/home", { replace: true })} />
      </section>
    </main>
  );
};

export default WelcomePage;
