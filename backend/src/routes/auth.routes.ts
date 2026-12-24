import { Router, Request, Response } from "express";
import { protect } from "../middleware/auth";
import { registerSession, revokeSession } from "../services/session.service";
import { validate } from "../middleware/validate";
import { loginUser, getUserById, signInWithVerifiedEmail, updateDisplayName } from "../services/auth.service";
import { googleSignIn, googleCredentialSignIn } from "../services/google.service";
import { sendEmailCode, verifyEmailCode } from "../services/emailCode.service";
import { loginSchema, googleAuthSchema, emailCodeRequestSchema, emailCodeVerifySchema, profileSchema } from "../schemas";

const router = Router();

router.post(
	"/google",
	validate(googleAuthSchema),
	async (req: Request, res: Response) => {
		const result = req.body.credential
			? await googleCredentialSignIn(req.body.credential)
			: await googleSignIn(req.body.accessToken);
		await registerSession(result.token,req.get("user-agent"));
		res.status(200).json(result);
	},
);

router.post("/signup", (_req, res) => {
	res.status(410).json({ message: "Create your account by verifying an email passcode." });
});

router.post(
	"/login",
	validate(loginSchema),
	async (req: Request, res: Response) => {
		const result = await loginUser(req.body);
		await registerSession(result.token,req.get("user-agent"));
		res.status(200).json(result);
	},
);

router.post("/email-code", validate(emailCodeRequestSchema), async (req, res) => {
	const result = await sendEmailCode(req.body.email.trim().toLowerCase());
	if (result.status === "unavailable") {
		res.status(503).json({ message: "Unable to send a passcode right now. Please try again later." });
		return;
	}
	if (result.status === "limited") {
		res.set("Retry-After", String(result.retryAfter));
		res.status(429).json({ message: "Please wait before requesting another passcode.", retryAfter: result.retryAfter });
		return;
	}
	res.status(202).json({ retryAfter: result.retryAfter });
});

router.post("/email-code/verify", validate(emailCodeVerifySchema), async (req, res) => {
	const { code } = req.body;
	const email = req.body.email.trim().toLowerCase();
	const verified = await verifyEmailCode(email, code);
	if (verified === null) {
		res.status(503).json({ message: "Passcode verification is temporarily unavailable." });
		return;
	}
	if (!verified) {
		res.status(400).json({ message: "That passcode is invalid or has expired. Check it or request a new one." });
		return;
	}
	res.set("Cache-Control", "no-store");
	const result=await signInWithVerifiedEmail(email);
	await registerSession(result.token,req.get("user-agent"));
	res.json(result);
});

router.post("/logout", protect, async (req, res) => {
	const { token, expiresAt } = req.authSession!;
	await revokeSession(token, expiresAt);
	res.status(204).end();
});

router.get("/me", protect, async (req: Request, res: Response) => {
	const user = await getUserById(req.user!.id);

	if (!user) {
		res.status(404).json({ message: "User not found" });
		return;
	}

	res.status(200).json(user);
});

router.patch("/me", protect, validate(profileSchema), async (req, res) => {
	res.set("Cache-Control", "no-store").json(await updateDisplayName(req.user!.id, req.body.name));
});

export default router;
