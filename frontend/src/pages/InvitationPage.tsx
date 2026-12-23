import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import api from "@/api/axios";
import { isAxiosError } from "axios";
import { useAuth } from "@/contexts/AuthContext";
import { secondaryButton } from "@/styles/buttons";

export default function InvitationPage() {
  const { id } = useParams();
  const { user, logout } = useAuth();
  const [status, setStatus] = useState<"loading" | "opened" | "unavailable" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!user || !id) return;
    const controller = new AbortController();
    setStatus("loading");
    api.post("/workspace/invitations/" + encodeURIComponent(id) + "/open", {}, { signal: controller.signal })
      .then(() => { if (!controller.signal.aborted) setStatus("opened"); })
      .catch(error => {
        if (!controller.signal.aborted) setStatus(isAxiosError(error) && error.response?.status === 404 ? "unavailable" : "error");
      });
    return () => controller.abort();
  }, [user?.id, id, attempt]);
  if (!user) return <Navigate replace to="/auth/login" state={{ inviteId: id }} />;
  if (status === "opened") return <Navigate replace to={"/shared/" + encodeURIComponent(id!)} />;
  return <main className="mx-auto max-w-lg space-y-4 p-6">
    <h1 className="text-2xl font-semibold">Shared note</h1>
    {status === "loading" ? <p role="status">Opening note…</p> : status === "error" ? <>
      <p role="alert">Couldn’t open the invitation.</p>
      <button className={secondaryButton + " px-4 py-2"} onClick={() => setAttempt(n => n + 1)}>Retry</button>
    </> : <>
      <p>This note is unavailable to {user.email}. Sign in with the invited email or ask the owner for access.</p>
      <button className={secondaryButton + " px-4 py-2"} onClick={() => void logout()}>Switch account</button>
      <Link className="block underline" to="/home">Go to workspace</Link>
    </>}
  </main>;
}
