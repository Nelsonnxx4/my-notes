import { Request, Response, NextFunction } from "express";
import { HttpError } from "../lib/httpError";
import {
	PrismaClientKnownRequestError,
	PrismaClientValidationError,
} from "@prisma/client/runtime/client";

export const errorHandler = (
	err: Error,
	_req: Request,
	res: Response,
	_next: NextFunction,
): void => {
	if (err instanceof HttpError) {
		res.status(err.status).json({ message: err.message });
		return;
	}

	console.error("[Error]", err.message);

	if (err instanceof PrismaClientKnownRequestError) {
		switch (err.code) {
			case "P2028":
				res.status(503).json({ message: "The database couldn't complete this request. Please try again." });
				return;
			case "P2002": {
				const field = (err.meta?.target as string[])?.join(", ") ?? "field";
				res
					.status(409)
					.json({ message: `A record with this ${field} already exists` });
				return;
			}
			case "P2025":
				res.status(404).json({ message: "Record not found" });
				return;
			case "P2003":
				res.status(400).json({ message: "Related record not found" });
				return;
			default:
				res.status(400).json({ message: "Database error", code: err.code });
				return;
		}
	}

	if (err instanceof PrismaClientValidationError) {
		res.status(400).json({ message: "Invalid data provided" });
		return;
	}

	// Network / connectivity errors — pg "Connection terminated" or Node ENOTFOUND etc.
	const networkCodes = new Set(["ENOTFOUND", "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EPIPE"]);
	if (
		networkCodes.has((err as NodeJS.ErrnoException).code ?? "") ||
		err.message === "Connection terminated unexpectedly"
	) {
		res.status(503).json({ message: "Database temporarily unavailable. Please try again." });
		return;
	}

	if ((err as { status?: number }).status === 413) {
		res.status(413).json({ message: "The upload exceeds the size limit." });
		return;
	}
	if ((err as { status?: number }).status === 400) {
		res.status(400).json({ message: "Invalid request." });
		return;
	}

	res.status(500).json({ message: "Internal server error" });
};
