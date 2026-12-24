import prisma from "../config/prisma";
import { authEmailSender } from "./authEmail.service";

// Task items are serialized by Tiptap and identified independently of their position.
export function activeTasks(content: string | null) {
  const ids: string[] = [];
  for (const [item] of (content ?? "").matchAll(/<li\s[^>]*>/gi)) {
    const id = item.match(/\bdata-task-id="([\w-]+)"/)?.[1];
    if (id && !item.includes('data-checked="true"')) ids.push(id);
  }
  return ids;
}

export function occurrence(dueAt: Date, cadence: string, now: Date) {
  const period =
    cadence === "daily" ? 86400000 : cadence === "weekly" ? 604800000 : 0;
  const elapsed = Math.max(0, now.getTime() - dueAt.getTime());
  const current = new Date(
    dueAt.getTime() + (period ? Math.floor(elapsed / period) * period : 0),
  );
  return {
    current,
    next: period ? new Date(current.getTime() + period) : null,
  };
}

export function emailReady() {
  return Boolean(
    authEmailSender() &&
      process.env.REMINDER_EMAIL_ENABLED === "true" &&
      /^https:\/\/[^/]+\/?$/.test(process.env.APP_PUBLIC_URL ?? ""),
  );
}

export async function deliverReminders(now = new Date()) {
  const send = authEmailSender();
  if (!send || !emailReady()) return;
  const ready = {
    email: true,
    dueAt: { lte: now },
    note: { deletedAt: null, user:{preferences:{is:{emailReminders:true}}} },
    OR: [{ retryAt: { lte: now } }, { retryAt: null, sentAt: null }],
  };
  const batch = await prisma.reminder.findMany({
    where: ready,
    take: 25,
    orderBy: { dueAt: "asc" },
    include: { note: { select: { user: { select: { email: true, preferences:{select:{hideContent:true}} } } } } },
  });
  for (const item of batch) {
    // Lease a single occurrence so overlapping API instances cannot both claim it.
    const lease = new Date(Math.max(now.getTime(),Date.now()) + 120000);
    const claim = await prisma.reminder.updateMany({
      where: { ...ready, id: item.id, AND: { dueAt: item.dueAt } },
      data: { retryAt: lease },
    });
    if (!claim.count) continue;
    const { current, next } = occurrence(item.dueAt, item.cadence, now);
    const url = new URL(
      "/notes/" + encodeURIComponent(item.noteId),
      process.env.APP_PUBLIC_URL,
    );
    const response = await send(
      item.note.user.email,
      {
        subject: "Your Not-lify reminder",
        text: (item.note.user.preferences?.hideContent!==false?"A reminder is due.":item.label) + "\n\nOpen note: " + url.href,
      },
      "reminder-" + item.id + "-" + current.getTime(),
    ).catch(() => null);
    if (response?.ok)
      await prisma.reminder.updateMany({
        where: { id: item.id, retryAt: lease },
        data: { sentAt: now, retryAt: next },
      });
  }
}

export function startReminderWorker() {
  if (!emailReady()) return;
  async function run() {
    try {
      await deliverReminders();
    } catch {
      console.warn("Reminder delivery failed. Retrying on the next check.");
    } finally {
      setTimeout(run, 30000).unref();
    }
  }
  void run();
}
