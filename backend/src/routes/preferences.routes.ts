import { Router } from "express";
import { z } from "zod";
import { protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import prisma from "../config/prisma";
import {
  listDevices,
  signOutDevice,
  signOutEverywhere,
} from "../services/session.service";

const router = Router();
router.use(protect);
router.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
const patch = z
  .strictObject({
    emailReminders: z.boolean(),
    invitationEmails: z.boolean(),
    banners: z.boolean(),
    hideContent: z.boolean(),
    templates: z.boolean(),
    confirmDelete: z.boolean(),
    shortcuts: z.boolean(),
    writing: z.boolean(),
    recording: z.boolean(),
    transcription: z.boolean(),
    showAssistant: z.boolean(),
    incoming: z.boolean(),
    defaultEdit: z.boolean(),
    font: z.enum([
      "inter",
      "georgia",
      "mono",
      "dmSans",
      "lora",
      "nunito",
      "spectral",
      "spaceMono",
    ]),
    background: z.enum([
      "#FFFFFF",
      "#FCEAA8",
      "#F7CBE9",
      "#CFEFFF",
      "#D8F5C8",
      "#FADFCF",
    ]),
    spacing: z.enum(["compact", "normal", "relaxed"]),
    shareAudio: z.enum(["ask", "always", "never"]),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0);

router.get("/", async (req, res) => {
  const userId = req.user!.id;
  res.json((await prisma.preferences.findUnique({ where: { userId } })) ?? {});
});
router.patch("/", validate(patch), async (req, res) => {
  const userId = req.user!.id;
  res.json(
    await prisma.preferences.upsert({
      where: { userId },
      create: { userId, ...req.body },
      update: req.body,
    }),
  );
});
router.get("/sessions", async (req, res) => {
  res.json(await listDevices(req.user!.id, req.authSession!.token));
});
router.delete("/sessions/:id", async (req, res) => {
  if (!/^[a-f0-9]{64}$/.test(req.params.id)) return res.sendStatus(400);
  await signOutDevice(req.user!.id, req.params.id);
  res.sendStatus(204);
});
router.delete("/sessions", async (req, res) => {
  await signOutEverywhere(req.user!.id);
  res.sendStatus(204);
});
export default router;
