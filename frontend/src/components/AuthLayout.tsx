import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import BrandMark from "@/components/BrandMark";

import "@/styles/auth.css";

export default function AuthLayout({
  title,
  children,
  compactControls = false,
}: {
  title: string;
  children: ReactNode;
  compactControls?: boolean;
}) {
  return (
    <main className={compactControls ? "auth-page auth-page-compact" : "auth-page"}>
      <section className="auth-panel" aria-labelledby="auth-heading">
        <div className="auth-content ui-enter">
          <Link className="auth-brand" to="/">
            <BrandMark className="h-10 w-10" />
            Not-lify
          </Link>
          <h1 id="auth-heading" className="auth-heading">{title}</h1>
          {children}
        </div>
      </section>

      <div className="auth-art" aria-hidden="true">
        <img
          src={import.meta.env.BASE_URL + "illustrations/auth-notebook.jpg"}
          alt=""
          width={1122}
          height={1402}
        />
      </div>
    </main>
  );
}
