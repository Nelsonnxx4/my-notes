import express, { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import prisma from "../config/prisma";
import { protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { HttpError } from "../lib/httpError";
import { updateLockedNote } from "../services/notes.service";
import { sendInvitation } from "../services/invitationEmail.service";

const router = Router();
router.use(protect);
router.use((_req, res, next) => {
	res.set("Cache-Control", "private, no-store");
	next();
});

const documentFields = { id: true, title: true, content: true, updatedAt: true } as const;
const memoFields = { id: true, createdAt: true } as const;
const memberFields = { canEdit: true, includeAudio:true, user: { select: { id: true, email: true } } } as const;
const unavailable = () => new HttpError(404, "This note is unavailable.");
const readable = (id: string, userId: string) => ({
	id,
	deletedAt: null,
	OR: [{ userId }, { members: { some: { userId,includeAudio:true } } }],
});

// Membership changes, edits and uploads serialize with trash and owner edits.
async function lockNote(tx: Prisma.TransactionClient, id: string, owner?: string) {
	const rows =
		owner === undefined
			? await tx.$queryRaw<
					{ user_id: string }[]
				>`SELECT user_id FROM notes WHERE id = ${id} AND deleted_at IS NULL FOR UPDATE`
			: await tx.$queryRaw<
					{ user_id: string }[]
				>`SELECT user_id FROM notes WHERE id = ${id} AND user_id = ${owner} AND deleted_at IS NULL FOR UPDATE`;
	if (!rows[0]) throw unavailable();
	return rows[0].user_id;
}

router.get("/shared", async (req, res) => {
	res.json(
		await prisma.noteMember.findMany({
			where: { userId: req.user!.id, note: { deletedAt: null } },
			select: {
				canEdit: true,
				note: {
					select: {
						id: true,
						title: true,
						updatedAt: true,
						user: { select: { email: true } },
					},
				},
			},
			orderBy: { note: { updatedAt: "desc" } },
		}),
	);
});

router.get("/shared/:id", async (req, res) => {
	const member = await prisma.noteMember.findFirst({
		where: { noteId: req.params.id, userId: req.user!.id, note: { deletedAt: null } },
		select: { canEdit: true, includeAudio:true, note: { select: documentFields } },
	});
	if (!member) throw unavailable();
	res.json(member);
});

const sharedEdit = z.strictObject({
	title: z.string().trim().min(1).max(255),
	content: z.string(),
	expected_updated_at: z.string().datetime(),
});

router.patch("/shared/:id", validate(sharedEdit), async (req, res) => {
	const id = req.params.id as string;
	const saved = await prisma.$transaction(async (tx) => {
		const owner = await lockNote(tx, id);
		const member = await tx.noteMember.findUnique({
			where: { noteId_userId: { noteId: id, userId: req.user!.id } },
		});
		if (!member) throw unavailable();
		if (!member.canEdit) throw new HttpError(403, "You have view access to this note.");
		const note = await updateLockedNote(tx, id, owner, req.body);
		if (!note) throw unavailable();
		return { id, title: note.title, content: note.content, updatedAt: note.updatedAt };
	});
	res.json(saved);
});

router.get("/:id/members", async (req, res) => {
	const note = await prisma.notes.findFirst({
		where: { id: req.params.id, userId: req.user!.id, deletedAt: null },
		select: { members: { select: memberFields, orderBy: { user: { email: "asc" } } }, invitations: true },
	});
	if (!note) throw unavailable();
	res.json([...note.members, ...note.invitations.map(invite => ({
		pending: true, canEdit: invite.canEdit, includeAudio:invite.includeAudio, user: { id: invite.id, email: invite.email },
	}))]);
});

const grant = z.object({
	email: z.string().trim().email().max(254).toLowerCase(),
	canEdit: z.boolean(),
	includeAudio:z.boolean().optional(),
});

router.post("/invitations/:id/open", async (req, res) => {
	const noteId = req.params.id;
	const { id: userId, email } = req.user!;
	await prisma.$transaction(async tx => {
		await lockNote(tx, noteId);
		const key = { noteId_userId: { noteId, userId } };
		const invite = await tx.noteInvitation.findUnique({ where: { noteId_email: { noteId, email: email.toLowerCase() } } });
		if (invite) {
			if ((await tx.preferences.findUnique({where:{userId}}))?.incoming===false) throw unavailable();
			const access={canEdit:invite.canEdit,includeAudio:invite.includeAudio};
			await tx.noteMember.upsert({ where: key, create: { noteId, userId, ...access }, update: access });
			await tx.noteInvitation.delete({ where: { id: invite.id } });
		} else if (!await tx.noteMember.findUnique({ where: key })) throw unavailable();
	});
	res.sendStatus(204);
});

router.put("/:id/members", validate(grant), async (req, res) => {
	const noteId = req.params.id as string;
	const notify = await prisma.$transaction(async (tx) => {
		await lockNote(tx, noteId, req.user!.id);
		const user = await tx.user.findFirst({ where: { email: {equals:req.body.email,mode:"insensitive"} }, select: { id: true,preferences:true } });
		const owner=await tx.preferences.findUnique({where:{userId:req.user!.id}});
		const includeAudio=owner?.shareAudio==="never"?false:owner?.shareAudio==="always"?true:req.body.includeAudio===true;
		const update={canEdit:req.body.canEdit,...(req.body.includeAudio!==undefined && {includeAudio:req.body.includeAudio})};
		const email = req.body.email as string;
		const pendingKey = { noteId_email: { noteId, email } };
		if (!user) {
			await tx.noteInvitation.upsert({ where: pendingKey, create: { noteId, email, canEdit: req.body.canEdit,includeAudio }, update });
			return true;
		}
		await tx.noteInvitation.deleteMany({ where: { noteId, email } });
		if (user.id === req.user!.id) throw new HttpError(400, "You already own this note.");
		const canEdit = req.body.canEdit as boolean;
		if(user.preferences?.incoming===false && !await tx.noteMember.findUnique({where:{noteId_userId:{noteId,userId:user.id}}}))
			throw new HttpError(403,"This account is not accepting invitations.");
		await tx.noteMember.upsert({
			where: { noteId_userId: { noteId, userId: user.id } },
			create: { noteId, userId: user.id, canEdit,includeAudio },
			update,
		});
		return user.preferences?.invitationEmails!==false && user.preferences?.incoming!==false;
	});
	if (req.query.notify === "true") {
		if(!notify) return res.json({sent:false,muted:true});
		const sent = await sendInvitation(noteId, req.user!.email, req.body.email, req.body.canEdit);
		res.json({ sent });
	} else res.sendStatus(204);
});

router.post("/:id/resend", validate(grant.pick({ email: true })), async (req, res) => {
	const noteId = req.params.id as string;
	const email = req.body.email as string;
	const current = await prisma.$transaction(async tx => {
		await lockNote(tx, noteId, req.user!.id);
		return await tx.noteInvitation.findUnique({ where: { noteId_email: { noteId, email } }, select: { canEdit: true } })
			?? await tx.noteMember.findFirst({ where: { noteId, user: { email } }, select: { canEdit: true } });
	});
	if (!current) throw new HttpError(404, "Access was removed.");
	const prefs=await prisma.preferences.findFirst({where:{user:{email:{equals:email,mode:"insensitive"}}}});
	if(prefs && (!prefs.invitationEmails || !prefs.incoming)) return res.json({sent:false,muted:true});
	res.json({ sent: await sendInvitation(noteId, req.user!.email, email, current.canEdit) });
});

router.delete("/:id/invitations/:inviteId", async (req, res) => {
	const { id, inviteId } = req.params;
	await prisma.$transaction(async tx => {
		await lockNote(tx, id, req.user!.id);
		const removed = await tx.noteInvitation.deleteMany({ where: { noteId: id, id: inviteId } });
		if (!removed.count) throw new HttpError(409, "Access changed. Reopen sharing to review it.");
	});
	res.sendStatus(204);
});

router.delete("/:id/members/:userId", async (req, res) => {
	const { id, userId } = req.params;
	await prisma.$transaction(async (tx) => {
		await lockNote(tx, id, req.user!.id);
		await tx.noteMember.deleteMany({ where: { noteId: id, userId } });
	});
	res.sendStatus(204);
});

router.get("/:id/memo", async (req, res) => {
	const note = await prisma.notes.findFirst({
		where: readable(req.params.id, req.user!.id),
		select: { memo: { select: memoFields } },
	});
	if (!note) throw unavailable();
	res.json(note.memo);
});

router.get("/:id/memo/:memoId", async (req, res) => {
	const memo = await prisma.voiceMemo.findFirst({
		where: { id: req.params.memoId, note: readable(req.params.id, req.user!.id) },
		select: { mediaType: true, audio: true },
	});
	if (!memo) throw unavailable();
	res.set("X-Content-Type-Options", "nosniff").type(memo.mediaType).send(Buffer.from(memo.audio));
});

const audioTypes = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/x-wav"];
function matchesAudioHeader(type: string, bytes: Buffer) {
	const start = bytes.toString("ascii", 0, 12);
	switch (type) {
		case "audio/webm":
			return bytes.subarray(0, 4).toString("hex") === "1a45dfa3";
		case "audio/ogg":
			return start.startsWith("OggS");
		case "audio/mp4":
			return start.slice(4, 8) === "ftyp";
		case "audio/mpeg":
			return start.startsWith("ID3") || (bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0);
		default:
			return start.startsWith("RIFF") && start.endsWith("WAVE");
	}
}

router.post(
	"/:id/memo",
	express.raw({ type: audioTypes, limit: "5mb", inflate: false }),
	async (req, res) => {
		const type = req.get("content-type")?.split(";")[0]?.toLowerCase().trim() ?? "";
		if (
			!audioTypes.includes(type) ||
			!Buffer.isBuffer(req.body) ||
			!matchesAudioHeader(type, req.body)
		) {
			throw new HttpError(415, "Choose a WebM, Ogg, MP4, MP3 or WAV audio file.");
		}
		const noteId = req.params.id as string;
		const audio = new Uint8Array(req.body);
		const memo = await prisma.$transaction(async (tx) => {
			await lockNote(tx, noteId, req.user!.id);
			if (await tx.voiceMemo.findUnique({ where: { noteId }, select: { id: true } })) {
				throw new HttpError(409, "This note already has a voice memo. Remove it before adding another.");
			}
			return tx.voiceMemo.create({ data: { noteId, audio, mediaType: type }, select: memoFields });
		});
		res.status(201).json(memo);
	},
);

router.delete("/:id/memo/:memoId", async (req, res) => {
	await prisma.$transaction(async (tx) => {
		await lockNote(tx, req.params.id, req.user!.id);
		await tx.voiceMemo.deleteMany({ where: { noteId: req.params.id, id: req.params.memoId } });
	});
	res.sendStatus(204);
});

export default router;
