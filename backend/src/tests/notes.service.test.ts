import { createNote, getNotesByUser, updateNote } from "../services/notes.service";
import prisma from "../config/prisma";

jest.mock("../config/prisma", () => ({
	__esModule: true,
	default: {
		$queryRaw: jest.fn(),
		$transaction: jest.fn((run) => run(prisma)),
		notes: {
			create: jest.fn(),
			findUnique: jest.fn(),
			update: jest.fn(),
			findMany: jest.fn(),
		},
	},
}));

const mockNotes = prisma.notes as unknown as {
	create: jest.Mock;
	findUnique: jest.Mock;
	update: jest.Mock;
	findMany: jest.Mock;
};

const baseNote = {
	id: "note-1",
	userId: "user-1",
	title: "Test",
	content: "",
	isPinned: false,
	isArchived: false,
	isFavorite: false,
	folderId: null,
	createdAt: new Date(),
	updatedAt: new Date(),
	noteTags: [{ tag: { id: 1, name: "work" } }],
};

test("createNote returns a formatted note with tags array", async () => {
	mockNotes.create.mockResolvedValue(baseNote);

	const note = await createNote("user-1", { title: "Test" }) as Record<string, unknown>;

	expect(note["title"]).toBe("Test");
	expect(note["tags"]).toEqual([{ id: 1, name: "work" }]);
});

test("rejects a task change when the note has been edited since it was read", async () => {
	mockNotes.findUnique.mockResolvedValue(baseNote);
	mockNotes.update.mockRejectedValueOnce({ code: "P2025" });
	const change = { content: "<p>Updated</p>", expected_updated_at: baseNote.updatedAt.toISOString() };
	await expect(updateNote(baseNote.id, baseNote.userId, change)).rejects.toMatchObject({ status: 409 });
	expect(mockNotes.update).toHaveBeenCalledWith(expect.objectContaining({
		where: { id: baseNote.id, userId: baseNote.userId, deletedAt: null, updatedAt: baseNote.updatedAt },
	}));
});

test("getNotesByUser returns formatted notes for a user", async () => {
	mockNotes.findMany.mockResolvedValue([baseNote]);

	const notes = await getNotesByUser("user-1") as Record<string, unknown>[];

	expect(notes).toHaveLength(1);
	expect(notes[0]?.["title"]).toBe("Test");
	expect(notes[0]?.["tags"]).toEqual([{ id: 1, name: "work" }]);
});

test("getNotesByUser filters by search term via findMany call", async () => {
	mockNotes.findMany.mockResolvedValue([]);

	await getNotesByUser("user-1", "hello");

	expect(mockNotes.findMany).toHaveBeenCalledWith(
		expect.objectContaining({
			where: expect.objectContaining({
				OR: expect.arrayContaining([
					expect.objectContaining({ title: expect.objectContaining({ contains: "hello" }) }),
				]),
			}),
		}),
	);
});
