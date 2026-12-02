import { primaryButton, secondaryButton } from "@/styles/buttons";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { OpenBook } from "trazo-stickers";
import { useNavigate, useLocation } from "react-router-dom";

const NotFoundPage = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[var(--app-ground)] px-6 text-center text-[var(--app-text)]">
      <motion.div
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center"
        initial={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        <div aria-hidden="true" className="mb-6 grid size-24 -rotate-3 place-items-center rounded-3xl bg-primary/30">
          <OpenBook size={72} />
        </div>

        <h1 className="mb-2 text-3xl font-medium tracking-tight">
          Page not found
        </h1>
        <p className="mb-8 max-w-xs text-sm leading-relaxed text-[var(--app-muted)]">
          <code className="rounded bg-[var(--app-raised)] px-1.5 py-0.5 font-mono text-xs wrap-anywhere">
            {pathname}
          </code>{" "}
          doesn&apos;t exist. It may have been moved or the link is wrong.
        </p>

        <div className="flex items-center gap-3">
          <button
            className={secondaryButton + " flex items-center gap-2 px-4 py-2.5 text-sm cursor-pointer"}
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={15} strokeWidth={2} />
            Go back
          </button>
          <button
            className={primaryButton + " flex items-center gap-2 px-4 py-2.5 text-sm cursor-pointer"}
            onClick={() => navigate("/home")}
          >
            Home
          </button>
        </div>
      </motion.div>
    </main>
  );
};

export default NotFoundPage;
