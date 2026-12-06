import { z } from "zod";

export const loginSchema = z.object({
	email: z.string().email("Invalid email address"),
	password: z.string().min(1, "Password is required"),
});

export const emailCodeRequestSchema = z.object({
	email: z.string().trim().max(254).email("Invalid email address"),
});

export const emailCodeVerifySchema = emailCodeRequestSchema.extend({
	code: z.string().regex(/^\d{6}$/, "Enter the six-digit passcode"),
});

export const googleAuthSchema = z.union([z.object({
	credential: z.string().min(1),
}), z.object({
	accessToken: z.string().min(1, "Google access token is required"),
})]);

export const profileSchema = z.object({
	name: z.string().trim().min(1).max(100),
});

export const createNoteSchema = z.object({
	title: z.string().min(1, "Title is required").max(255, "Title is too long"),
	content: z.string().optional(),
	tag_ids: z.array(z.number().int().positive()).optional(),
	folder_id: z.string().trim().min(1).optional(),
});

export const updateNoteSchema = z
	.object({
		expected_updated_at: z.string().datetime().optional(),
		title: z.string().min(1).max(255).optional(),
		content: z.string().optional(),
		is_pinned: z.boolean().optional(),
		is_archived: z.boolean().optional(),
		is_favorite: z.boolean().optional(),
		tag_ids: z.array(z.number().int().positive()).optional(),
		folder_id: z.string().trim().min(1).nullable().optional(),
	})
	.refine((data) => Object.keys(data).some(key => key !== "expected_updated_at"), {
		message: "At least one field must be provided",
	});

export const moveNoteSchema = z.object({ folder_id: z.string().trim().min(1).nullable() });

export const createTagSchema = z.object({
	name: z
		.string()
		.min(1, "Tag name is required")
		.max(50, "Tag name is too long")
		.trim(),
});

export const updateTagSchema = z.object({
	name: z
		.string()
		.min(1, "Tag name is required")
		.max(50, "Tag name is too long")
		.trim(),
});

export const createFolderSchema = z.object({
	name: z
		.string()
		.min(1, "Folder name is required")
		.max(100, "Folder name is too long")
		.trim(),
});

export const updateFolderSchema = z.object({
	name: z
		.string()
		.min(1, "Folder name is required")
		.max(100, "Folder name is too long")
		.trim(),
});
