import prisma from "../config/prisma";
import type { CreateFolderDTO, UpdateFolderDTO } from "../types";

const folderSelect = (userId: string) => ({
	id: true,
	name: true,
	userId: true,
	createdAt: true,
	updatedAt: true,
	_count: { select: { notes: { where: { userId, deletedAt: null } } } },
}) as const;

const formatFolder = (folder: {
	_count: { notes: number };
	id: string;
	name: string;
	userId: string;
	createdAt: Date;
	updatedAt: Date;
}) => {
	const { _count, ...rest } = folder;
	return { ...rest, noteCount: _count.notes };
};

export const getFoldersByUser = async (userId: string) => {
	const folders = await prisma.folder.findMany({
		where: { userId },
		select: folderSelect(userId),
		orderBy: { updatedAt: "desc" },
	});
	return folders.map(formatFolder);
};

export const getFolderById = async (folderId: string, userId: string) => {
	const folder = await prisma.folder.findFirst({
		where: { id: folderId, userId },
		select: {
			...folderSelect(userId),
			notes: {
				where: { userId, isArchived: false, deletedAt: null },
				select: {
					id: true,
					title: true,
					content: true,
					isPinned: true,
					isFavorite: true,
					updatedAt: true,
					noteTags: {
						where: { tag: { userId } },
						select: { tag: { select: { id: true, name: true } } },
					},
				},
				orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
			},
		},
	});

	if (!folder) return null;

	const { _count, notes, ...rest } = folder;

	return {
		...rest,
		noteCount: _count.notes,
		notes: notes.map(({ noteTags, ...note }) => ({
			...note,
			tags: noteTags.map(({ tag }) => tag),
		})),
	};
};

export const createFolder = async (
	userId: string,
	{ name }: CreateFolderDTO,
) => {
	const existing = await prisma.folder.findFirst({
		where: { userId, name: name.trim() },
	});
	if (existing) return { error: "You have a folder with this name already " };

	const folder = await prisma.folder.create({
		data: { name: name.trim(), userId },
		select: folderSelect(userId),
	});
	return { data: formatFolder(folder) };
};

export const updateFolder = async (
	folderId: string,
	userId: string,
	{ name }: UpdateFolderDTO,
) => {
	const existing = await prisma.folder.findFirst({
		where: { id: folderId, userId },
	});
	if (!existing) return null;

	const folder = await prisma.folder.update({
		where: { id: folderId },
		data: { name: name.trim() },
		select: folderSelect(userId),
	});
	return formatFolder(folder);
};

export const deleteFolder = async (folderId: string, userId: string) => {
	const existing = await prisma.folder.findFirst({
		where: { id: folderId, userId },
	});
	if (!existing) return false;

	await prisma.folder.delete({ where: { id: folderId } });
	return true;
};

export const moveNoteToFolder = async (
	noteId: string,
	folderId: string | null,
	userId: string,
) => {
	const note = await prisma.notes.findFirst({ where: { id: noteId, userId, deletedAt: null } });
	if (!note) return null;

	if (folderId) {
		const folder = await prisma.folder.findFirst({
			where: { id: folderId, userId },
		});
		if (!folder) return null;
	}

	return prisma.notes.update({
		where: { id: noteId, userId, deletedAt: null },
		data: { folderId },
		select: { id: true, folderId: true, title: true, updatedAt: true },
	});
};
