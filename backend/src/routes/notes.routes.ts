import { Router, Request, Response } from "express";
import { protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createNoteSchema, updateNoteSchema } from "../schemas";
import {
	getNotesByUser,
	getNoteById,
	createNote,
	updateNote,
	deleteNote,
	getArchivedNotes,
	getTrash, restoreNote, getVersions, getVersion,
} from "../services/notes.service";

const router = Router();

router.use(protect);

router.get("/", async (req: Request, res: Response) => {
	const search = typeof req.query.q === "string" ? req.query.q : undefined;
	const tagId =
		typeof req.query.tag === "string" ? Number(req.query.tag) : undefined;

	const notes = await getNotesByUser(req.user!.id, search, tagId);

	res.status(200).json(notes);
});

router.get("/archived", async (req: Request, res: Response) => {
	const notes = await getArchivedNotes(req.user!.id);

	res.status(200).json(notes);
});

router.get("/trash", async (req, res) => {
	res.json(await getTrash(req.user!.id));
});

router.post("/:id/restore", async (req, res) => {
	const restored = await restoreNote(req.params.id, req.user!.id);
	res.status(restored.count ? 204 : 404).end();
});

router.get("/:id/versions", async (req, res) => {
	res.json(await getVersions(req.params.id, req.user!.id, typeof req.query.before === "string" ? req.query.before : undefined));
});

router.get("/:id/versions/:versionId", async (req, res) => {
	const version = await getVersion(req.params.versionId, req.params.id, req.user!.id);
	if (!version) { res.sendStatus(404); return; }
	res.json(version);
});

router.get("/:id", async (req: Request, res: Response) => {
	const note = await getNoteById(req.params["id"] as string, req.user!.id);

	if (!note) {
		res.status(404).json({ message: "Note not found" });
		return;
	}

	res.status(200).json(note);
});

router.post(
	"/",
	validate(createNoteSchema),
	async (req: Request, res: Response) => {
		const note = await createNote(req.user!.id, req.body);
		res.status(201).json(note);
	},
);

router.patch(
	"/:id",
	validate(updateNoteSchema),
	async (req: Request, res: Response) => {
		const note = await updateNote(
			req.params["id"] as string,
			req.user!.id,
			req.body,
		);

		if (!note) {
			res.status(404).json({ message: "Note not found" });
			return;
		}

		res.status(200).json(note);
	},
);

router.delete("/:id", async (req: Request, res: Response) => {
	const deleted = await deleteNote(req.params["id"] as string, req.user!.id);

	if (!deleted) {
		res.status(404).json({ message: "Note not found" });
		return;
	}

	res.status(200).json({ message: "Note deleted successfully" });
});

export default router;
