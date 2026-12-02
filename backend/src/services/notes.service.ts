import type { Prisma } from "@prisma/client";
import prisma from "../config/prisma";
import { HttpError } from "../lib/httpError";
import type { CreateNoteDTO, UpdateNoteDTO } from "../types";

const noteForUser = (userId: string) => ({
	id: true,
	userId: true,
	title: true,
	content: true,
	isPinned: true,
	isArchived: true,
	isFavorite: true,
	folderId: true,
	createdAt: true,
	updatedAt: true,
	folder: { select: { userId: true } },
	noteTags: {
		where: { tag: { userId } },
		select: { tag: { select: { id: true, name: true } } },
	},
}) as const;

type NoteWithTags = Prisma.NotesGetPayload<{ select: ReturnType<typeof noteForUser> }>;

const formatNote = ({ noteTags, folder, ...note }: NoteWithTags) => {
	return {
		...note,
		folderId: folder?.userId === note.userId ? note.folderId : null,
		tags: noteTags.map(({ tag }) => tag),
	};
};

const validateRelations = async (
	db: Prisma.TransactionClient,
	userId: string,
	folderId: string | null | undefined,
	tagIds: number[] | undefined,
) => {
	if (folderId && !await db.folder.findUnique({ where: { id: folderId, userId }, select: { id: true } })) {
		throw new HttpError(400, "The selected folder or tags are unavailable.");
	}
	if (tagIds?.length) {
		const count = await db.tags.count({ where: { id: { in: tagIds }, userId } });
		if (count !== tagIds.length) {
			throw new HttpError(400, "The selected folder or tags are unavailable.");
		}
	}
};

export const getNotesByUser = async (userId: string, search?: string, tagId?: number) => {
	const notes = await prisma.notes.findMany({
		where: {
			userId,
			isArchived: false,
			...(search && {
				OR: [
					{ title: { contains: search, mode: "insensitive" } },
					{ content: { contains: search, mode: "insensitive" } },
				],
			}),
			...(tagId && { noteTags: { some: { tagId, tag: { userId } } } }),
		},
		select: noteForUser(userId),
		orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
	});

	return notes.map(formatNote);
};

export const getNoteById = async (noteId: string, userId: string) => {
	const note = await prisma.notes.findUnique({
		where: { id: noteId, userId },
		select: noteForUser(userId),
	});
	return note ? formatNote(note) : null;
};

export const getArchivedNotes = async (userId: string) => {
	const notes = await prisma.notes.findMany({
		where: { userId, isArchived: true },
		select: noteForUser(userId),
		orderBy: { updatedAt: "desc" },
	});
	return notes.map(formatNote);
};

export const getFavoriteNotes = async (userId: string) => {
	const notes = await prisma.notes.findMany({
		where: { userId, isFavorite: true, isArchived: false },
		select: noteForUser(userId),
		orderBy: { updatedAt: "desc" },
	});
	return notes.map(formatNote);
};

export const createNote = async (
	userId: string,
	{ title, content, tag_ids, folder_id }: CreateNoteDTO,
) => {
	const tagIds = [...new Set(tag_ids)];
	const note = await prisma.$transaction(async (tx) => {
		await validateRelations(tx, userId, folder_id, tagIds);
		return tx.notes.create({
			data: {
				userId,
				title,
				content,
				...(folder_id && { folderId: folder_id }),
				...(tagIds.length && {
					noteTags: { create: tagIds.map((tagId) => ({ tagId })) },
				}),
			},
			select: noteForUser(userId),
		});
	});

	return formatNote(note);
};

export const updateNote = async (
	noteId: string,
	userId: string,
	{ title, content, is_pinned, is_archived, is_favorite, tag_ids, folder_id, expected_updated_at }: UpdateNoteDTO,
) => {
	const tagIds = tag_ids && [...new Set(tag_ids)];
	const note = await prisma.$transaction(async (tx) => {
		const where = { id: noteId, userId };
		if (!await tx.notes.findUnique({ where, select: { id: true } })) return null;

		await validateRelations(tx, userId, folder_id, tagIds);
		return tx.notes.update({
			where: { ...where, ...(expected_updated_at && { updatedAt: new Date(expected_updated_at) }) },
			data: {
				...(title !== undefined && { title }),
				...(content !== undefined && { content }),
				...(is_pinned !== undefined && { isPinned: is_pinned }),
				...(is_archived !== undefined && { isArchived: is_archived }),
				...(is_favorite !== undefined && { isFavorite: is_favorite }),
				...(folder_id !== undefined && { folderId: folder_id }),
				...(tagIds && {
					noteTags: {
						deleteMany: {},
						create: tagIds.map((tagId) => ({ tagId })),
					},
				}),
			},
			select: noteForUser(userId),
		}).catch((error: unknown) => {
			if (expected_updated_at && typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
				throw new HttpError(409, "This note changed. Refresh it and try again.");
			}
			throw error;
		});
	});

	return note ? formatNote(note) : null;
};

export const deleteNote = async (noteId: string, userId: string) => {
	const deleted = await prisma.notes.deleteMany({ where: { id: noteId, userId } });
	return deleted.count === 1;
};
