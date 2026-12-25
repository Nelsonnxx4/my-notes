import { Router } from "express";
import { z } from "zod";
import prisma from "../config/prisma";
import { protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { HttpError } from "../lib/httpError";
import { activeTasks, emailReady, occurrence } from "../services/reminders";

const routes = Router();
routes.use(protect);
routes.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
const owner = (userId: string) => ({ userId, deletedAt: null });
routes.get("/", async (req, res) => {
  const rows = await prisma.reminder.findMany({
    where: { note: owner(req.user!.id) },
    include: { note: { select: { title: true } } },
  });
  const now = new Date();
  res.json({
    emailReady: emailReady(),
    items: rows.map((row) => ({
      ...row,
      dueAt: occurrence(row.dueAt, row.cadence, now).current,
    })),
  });
});

const create = z.strictObject({
  noteId: z.string().min(1).max(128),
  taskId: z.string().uuid().optional(),
  label: z.string().trim().min(1).max(180),
  dueAt: z.string().datetime(),
  cadence: z.enum(["once", "daily", "weekly"]),
  email: z.boolean(),
});
routes.post("/", validate(create), async (req, res) => {
  const data = req.body as z.infer<typeof create>;
  if (Date.parse(data.dueAt) <= Date.now())
    throw new HttpError(400, "Choose a future time.");
  if (data.email && !emailReady())
    throw new HttpError(503, "Email reminders are unavailable right now.");
  const item = await prisma.$transaction(async (tx) => {
    const notes = await tx.$queryRaw<
      { content: string | null }[]
    >`SELECT content FROM notes WHERE id = ${data.noteId} AND user_id = ${req.user!.id} AND deleted_at IS NULL FOR UPDATE`;
    if (!notes.length) throw new HttpError(404, "Note unavailable.");
    if (data.taskId && !activeTasks(notes[0].content).includes(data.taskId))
      throw new HttpError(409, "Task changed. Refresh and try again.");
    return tx.reminder.create({ data });
  });
  res.status(201).json(item);
});
routes.patch(
  "/:id",
  validate(
    z.strictObject({
      action: z.enum(["snooze", "done"]),
      dueAt: z.string().datetime(),
    }),
  ),
  async (req, res) => {
    const where = { id: String(req.params.id), note: owner(req.user!.id) };
    const row = await prisma.reminder.findFirst({ where });
    if (!row) throw new HttpError(404, "Reminder unavailable.");
    const now = new Date();
    const { current, next } = occurrence(row.dueAt, row.cadence, now);
    if (current > now || current.toISOString() !== req.body.dueAt)
      throw new HttpError(409, "Reminder changed. Refresh and try again.");
    const dueAt =
      req.body.action === "snooze" ? new Date(now.getTime() + 600000) : next;
    const match = { ...where, dueAt: row.dueAt };
    const result = dueAt
      ? await prisma.reminder.updateMany({
          where: match,
          data: { dueAt, retryAt: null, sentAt: null },
        })
      : await prisma.reminder.deleteMany({ where: match });
    if (!result.count) throw new HttpError(409, "Reminder changed.");
    res.sendStatus(204);
  },
);
routes.delete("/:id", async (req, res) => {
  await prisma.reminder.deleteMany({
    where: { id: req.params.id, note: owner(req.user!.id) },
  });
  res.sendStatus(204);
});
export default routes;
