import { createHash, createHmac, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import jwt from "jsonwebtoken";
import request from "supertest";

import app from "../../index";
import prisma from "../../config/prisma";
import redis from "../../config/redis";
import { deliverReminders, occurrence } from "../../services/reminders";

const run = randomUUID();
const addresses = new Set<string>();
const redisKeys = new Set<string>();
const mail = new Map<string, string>();
let ip = 0;
let deliveryStatus = 202;
let googleProfile: { sub: string; email: string; email_verified: boolean };
let googleStatus = 200;

function address(name: string, domain = "example.test") {
	const email = "integration-" + run + "-" + name + "@" + domain;
	addresses.add(email);
	return email;
}

function challengeKey(email: string) {
	const hash = createHmac("sha256", process.env.JWT_SECRET!)
		.update("email-code:" + email.toLowerCase())
		.digest("hex");
	const key = "auth:email:{" + hash + "}";
	for (const name of [key, key + ":cooldown", key + ":sends"]) redisKeys.add(name);
	return key;
}

const auth = (action: string) => request(app)
	.post("/api/auth/" + action)
	.set("X-Forwarded-For", "192.0.2." + ip);

async function sendCode(email: string) {
	challengeKey(email);
	const response = await auth("email-code").send({ email });
	expect(response.status).toBe(202);
	expect(response.body).toEqual({ retryAfter: 60 });
	const code = mail.get(email.toLowerCase());
	if (!code) throw new Error("Passcode was absent from the test inbox.");
	return code;
}

function verify(email: string, code: string) {
	return auth("email-code/verify").send({ email, code });
}

function sessionFor(user: { id: string; email: string }) {
	return jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET!, {
		expiresIn: "5m",
		jwtid: randomUUID(),
	});
}

async function seedUser(email: string) {
	return prisma.user.create({ data: { email, password: "fixture-account-without-password-login" } });
}

beforeAll(async () => {
	app.set("trust proxy", 1);
	await prisma.$connect();
	for (let attempt = 0; attempt < 30 && !redis.isReady; attempt++) await delay(100);
	expect(redis.isReady).toBe(true);
});

beforeEach(() => {
	ip += 1;
	deliveryStatus = 202;
	googleStatus = 200;
	mail.clear();

	jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
		const url = new URL(String(input));
		if (url.origin === "https://api.resend.com" && url.pathname === "/emails") {
			if (deliveryStatus >= 400) return new Response(null, { status: deliveryStatus });
			const body = JSON.parse(String(init?.body)) as { to: [string]; text: string };
			if (body.text.includes("Open note: ")) {
				mail.set(body.to[0], body.text);
				return new Response(null, { status: 202 });
			}
			const code = body.text.match(/\b\d{6}\b/)?.[0];
			if (!code) throw new Error("Mail request did not contain a six-digit code.");
			mail.set(body.to[0], code);
			return new Response(null, { status: deliveryStatus });
		}

		if (url.origin === "https://oauth2.googleapis.com" && url.pathname === "/tokeninfo") {
			if (googleStatus >= 400) return new Response(null, { status: googleStatus });
			return Response.json({ aud: "integration-client", expires_in: 3600, sub: googleProfile.sub });
		}
		if (url.origin === "https://www.googleapis.com" && url.pathname === "/oauth2/v3/userinfo") {
			return Response.json(googleProfile);
		}

		throw new Error("Unexpected HTTP request in the integration test.");
	});
});

afterEach(() => jest.restoreAllMocks());

afterAll(async () => {
	try {
		if (addresses.size) await prisma.user.deleteMany({ where: { email: { in: [...addresses] } } });
		if (redis.isReady && redisKeys.size) await redis.del([...redisKeys]);
	} finally {
		await prisma.$disconnect();
		if (redis.isOpen) redis.destroy();
	}
});

test("health reports that the API and its backing services are ready", async () => {
	expect((await request(app).get("/healthz")).body).toEqual({ status: "ok" });
	expect((await request(app).get("/readyz")).body).toEqual({ status: "ready" });
});

test("reminders are private, retry once due, and move to the next occurrence", async () => {
 const old = process.env;
 process.env = {...old, REMINDER_EMAIL_ENABLED:"true", APP_PUBLIC_URL:"https://notes.example.test"};
 try {
  const owner = await seedUser(address("reminder-owner"));
  await prisma.preferences.create({data:{userId:owner.id,emailReminders:true,hideContent:false}});
  const other = await seedUser(address("reminder-guest"));
  const token = "Bearer "+sessionFor(owner);
  const guest = "Bearer "+sessionFor(other);
  const note = await prisma.notes.create({data:{title:"Plan",userId:owner.id}});
  const path="/api/reminders";
  const input={noteId:note.id,label:"Review",dueAt:new Date(Date.now()+60000).toISOString(),email:true,cadence:"daily"};
  await request(app).post(path).set("Authorization",guest).send(input).expect(404);
  await request(app).post(path).set("Authorization",token).send({...input,dueAt:"bad"}).expect(400);
  const {body}=await request(app).post(path).set("Authorization",token).send(input).expect(201);
  const url=path+"/"+body.id;
  await request(app).delete(url).set("Authorization",guest).expect(204);
  expect((await request(app).get(path).set("Authorization",guest)).body.items).toEqual([]);
  const dueAt=new Date(Date.now()-60000);
  await prisma.reminder.update({where:{id:body.id},data:{dueAt}});
  deliveryStatus=503;
  await deliverReminders();
  expect(mail.size).toBe(0);
  deliveryStatus=202;
  const retry=new Date(Date.now()+180000);
  await prisma.preferences.update({where:{userId:owner.id},data:{emailReminders:false}});
  await deliverReminders(retry);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  await prisma.preferences.update({where:{userId:owner.id},data:{emailReminders:true}});
  await Promise.all([deliverReminders(retry),deliverReminders(retry)]);
  expect(mail.get(owner.email)).toContain("Review");
  expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  await prisma.preferences.update({where:{userId:owner.id},data:{hideContent:true}});
  await deliverReminders(new Date(+retry+86400000));
  expect(mail.get(owner.email)).toContain("A reminder is due.");
  expect(mail.get(owner.email)).not.toContain("Review");
  await request(app).patch(url).set("Authorization",token).send({action:"done",dueAt}).expect(204);
  const scheduled=(await request(app).get(path).set("Authorization",token)).body.items[0];
  expect(scheduled.dueAt).toBe(new Date(+dueAt+86400000).toISOString());
  expect(occurrence(dueAt,"weekly",new Date(+dueAt+8*86400000)).current.getTime()).toBe(+dueAt+7*86400000);
  await prisma.reminder.update({where:{id:body.id},data:{dueAt}});
  await request(app).patch(url).set("Authorization",token).send({action:"snooze",dueAt}).expect(204);
  expect((await prisma.reminder.findUniqueOrThrow({where:{id:body.id}})).dueAt.getTime()).toBeGreaterThan(Date.now()+590000);
  await request(app).delete(url).set("Authorization",token).expect(204);
 } finally {process.env=old;}
});

test("completing a linked checklist item cancels its reminder", async()=>{
 const owner=await seedUser(address("tasks"));
 const token="Bearer "+sessionFor(owner);
 const taskId=randomUUID();
 const content='<ul data-type="taskList"><li data-type="taskItem" data-task-id="'+taskId+'" data-checked="false"><p>Read</p></li></ul>';
 const note=await prisma.notes.create({data:{title:"Books",content,userId:owner.id}});
 const input={noteId:note.id,taskId,label:"Read",dueAt:new Date(Date.now()+60000).toISOString(),email:false,cadence:"once"};
 await request(app).post("/api/reminders").set("Authorization",token).send(input).expect(201);
 await request(app).patch("/api/notes/"+note.id).set("Authorization",token).send({content:content.replace("false","true")}).expect(200);
 expect(await prisma.reminder.count({where:{noteId:note.id}})).toBe(0);
 await request(app).post("/api/reminders").set("Authorization",token).send(input).expect(409);
});

test("assistant validates requests and restricts transcription to the memo owner", async()=>{
 const old=process.env;
 process.env={...old,GEMINI_API_KEY:"",GEMINI_WRITING_MODEL:"",GEMINI_TRANSCRIPTION_MODEL:""};
 try {
  const owner=await seedUser(address("ai-owner"));
  const other=await seedUser(address("ai-guest"));
  const token="Bearer "+sessionFor(owner);
  const note=await prisma.notes.create({data:{title:"Meeting",userId:owner.id}});
  const memo=await prisma.voiceMemo.create({data:{noteId:note.id,mediaType:"audio/webm",audio:new Uint8Array([1,2])}});
  const path="/api/assistant/write";
  await request(app).post(path).expect(401);
  const write=(action="summarize")=>request(app).post(path).set("Authorization",token)
   .send({action,text:"Hello",language:"French"});
  await write().expect(503);
  process.env.GEMINI_API_KEY="test-gemini";
  await request(app).post(path).set("Authorization",token).send({action:"translate",text:"Hey"}).expect(400);
  const audio="/api/assistant/transcribe/"+memo.id;
  await request(app).post(audio).set("Authorization","Bearer "+sessionFor(other)).expect(404);
  await request(app).patch("/api/preferences").set("Authorization",token).send({writing:false,transcription:false}).expect(200);
  await request(app).post(path).set("Authorization",token).send({action:"summarize",text:"Hello"}).expect(403);
  await request(app).post(audio).set("Authorization",token).expect(403);
  await request(app).patch("/api/preferences").set("Authorization",token).send({writing:true,transcription:true}).expect(200);
  expect(globalThis.fetch).not.toHaveBeenCalled();
  const mock=jest.mocked(globalThis.fetch);
  delete process.env.GEMINI_API_KEY;
  await request(app).post(audio).set("Authorization",token).expect(503);
  process.env.GEMINI_API_KEY="test-gemini";
  for(const action of ["summarize","proofread","expand","actions","translate"]){
   mock.mockResolvedValueOnce(Response.json({candidates:[{finishReason:"STOP",content:{
    parts:[{thought:true,text:"excluded"},{text:"Bon"},{text:"jour"}]}}]}));
   await write(action).expect(200,{text:"Bonjour"});
   const [url,options]=mock.mock.calls.at(-1)!;
   expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent");
   expect(options?.headers).toEqual({"x-goog-api-key":"test-gemini","Content-Type":"application/json"});
   const body=JSON.parse(String(options?.body));
   expect(body.systemInstruction.parts[0].text).toBeTruthy();
   expect(JSON.parse(body.contents[0].parts[0].text)).toEqual({text:"Hello",...(action==="translate"&&{language:"French"})});
  }
  mock.mockResolvedValueOnce(Response.json({promptFeedback:{blockReason:"SAFETY"}}));
  await write().expect(422);
  mock.mockResolvedValueOnce(Response.json({candidates:[{finishReason:"MAX_TOKENS",content:{parts:[{text:"partial"}]}}]}));
  await write().expect(422);
  mock.mockResolvedValueOnce(new Response("provider details",{status:429}));
  await write().expect(429);
  mock.mockResolvedValueOnce(Response.json({candidates:[]}));
  await write().expect(502);
  const reply=(text:string)=>Response.json({candidates:[{finishReason:"STOP",content:{
    parts:[{thought:true,text:"ignored"},{text:JSON.stringify({text})}]}}]});
  mock.mockResolvedValueOnce(reply("Transcript"));
  await request(app).post(audio).set("Authorization",token).expect(200,{text:"Transcript"});
  const [url,options]=mock.mock.calls.at(-1)!;
  expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent");
  expect(JSON.parse(String(options?.body)).contents[0].parts[1].inlineData)
    .toEqual({mimeType:"audio/webm",data:"AQI="});
  mock.mockResolvedValueOnce(reply("   "));
  await request(app).post(audio).set("Authorization",token).expect(422);
  mock.mockResolvedValueOnce(new Response("sensitive details",{status:500}));
  const failure=await request(app).post(audio).set("Authorization",token).expect(502);
  expect(failure.text).not.toMatch(/sensitive details|Gemini|OpenAI|server/i);
  mock.mockResolvedValueOnce(Response.json({candidates:[{finishReason:"MAX_TOKENS",content:{parts:[{text:"partial"}]}}]}));
  await request(app).post(audio).set("Authorization",token).expect(422);
  mock.mockResolvedValueOnce(Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:"broken JSON"}]}}]}));
  await request(app).post(audio).set("Authorization",token).expect(502);
  await prisma.notes.update({where:{id:note.id},data:{deletedAt:new Date()}});
  const calls = mock.mock.calls.length;
  await request(app).post(audio).set("Authorization",token).expect(404);
  expect(mock).toHaveBeenCalledTimes(calls);
 } finally {process.env=old;}
});

test("preferences are private and device revocation covers registered and older sessions", async()=>{
 const owner=await seedUser(address("devices"));
 const guest=await seedUser(address("devices-other"));
 const a="Bearer "+sessionFor(owner), b="Bearer "+sessionFor(owner);
 const unseen="Bearer "+sessionFor(owner), other="Bearer "+sessionFor(guest);
 const path="/api/preferences";
 const get=(token:string)=>request(app).get(path).set("Authorization",token);
 await request(app).patch(path).set("Authorization",a).send({userId:guest.id}).expect(400);
 await request(app).patch(path).set("Authorization",a).send({font:"lora",shortcuts:false}).expect(200);
 expect((await get(b)).body).toMatchObject({font:"lora",shortcuts:false});
 expect((await get(other)).body).toEqual({});
 const devices=path+"/sessions";
 const result=await request(app).get(devices).set("Authorization",a).expect(200);
 expect(result.body).toHaveLength(2);
 const id=result.body.find((s:{current:boolean})=>!s.current).id;
 await request(app).delete(devices+"/"+id).set("Authorization",other).expect(204);
 await get(b).expect(200);
 await request(app).delete(devices+"/"+id).set("Authorization",a).expect(204);
 await get(b).expect(401);
 await request(app).delete(devices).set("Authorization",a).expect(204);
 await get(a).expect(401);
 await get(unseen).expect(401);
 await get(other).expect(200);
 const fresh=await verify(owner.email,await sendCode(owner.email));
 await get("Bearer "+fresh.body.token).expect(200);
});

test("invitation preferences mute delivery, block new grants and keep audio separate from note access",async()=>{
 const owner=await seedUser(address("private-owner"));
 const guest=await seedUser(address("private-guest"));
 const auth="Bearer "+sessionFor(owner), recipient="Bearer "+sessionFor(guest);
 const note=await prisma.notes.create({data:{title:"Private",userId:owner.id}});
 const memo=await prisma.voiceMemo.create({data:{noteId:note.id,mediaType:"audio/webm",audio:new Uint8Array([1])}});
 const prefix="/api/workspace/"+note.id;
 const grant=()=>request(app).put(prefix+"/members?notify=true").set("Authorization",auth).send({email:guest.email,canEdit:false,includeAudio:false});
 const update=(incoming:boolean)=>request(app).patch("/api/preferences").set("Authorization",recipient).send({incoming,invitationEmails:false}).expect(200);
 await update(false);
 await grant().expect(403);
 await update(true);
 await grant().expect(200,{sent:false,muted:true});
 await request(app).post(prefix+"/resend").set("Authorization",auth).send({email:guest.email}).expect(200,{sent:false,muted:true});
 expect(globalThis.fetch).not.toHaveBeenCalled();
 await request(app).get("/api/workspace/shared/"+note.id).set("Authorization",recipient).expect(200);
 await request(app).get(prefix+"/memo").set("Authorization",recipient).expect(404);
 await request(app).get(prefix+"/memo/"+memo.id).set("Authorization",recipient).expect(404);
 await request(app).put(prefix+"/members").set("Authorization",auth).send({email:guest.email,canEdit:false,includeAudio:true}).expect(204);
 await request(app).get(prefix+"/memo/"+memo.id).set("Authorization",recipient).expect(200);
});

test("an emailed invitation survives a delivery failure and opens for the verified recipient", async () => {
	process.env.APP_PUBLIC_URL = "https://notes.example.test";
	const owner = await seedUser(address("invite-owner"));
	const recipient = address("invite-new");
	const ownerAuth = "Bearer " + sessionFor(owner);
	const note = await prisma.notes.create({ data: { userId: owner.id, title: "Private title", content: "Private body" } });
	const endpoint = "/api/workspace/" + note.id + "/members";
	const send = () => request(app).put(endpoint + "?notify=true").set("Authorization", ownerAuth).send({ email: recipient, canEdit: true });
	deliveryStatus = 503;
	expect((await send().expect(200)).body.sent).toBe(false);
	deliveryStatus = 202;
	expect((await send().expect(200)).body.sent).toBe(true);
	const message = mail.get(recipient);
	const resend = await request(app).post("/api/workspace/" + note.id + "/resend")
		.set("Authorization", ownerAuth).send({ email: recipient }).expect(200);
	expect(resend.body.sent).toBe(true);
	expect(message).toContain("https://notes.example.test/invite/" + note.id);
	expect(message).not.toContain("Private");
	const open = (auth: string) => request(app).post("/api/workspace/invitations/" + note.id + "/open").set("Authorization", auth);
	await open(ownerAuth).expect(404);
	const list = await request(app).get(endpoint).set("Authorization", ownerAuth);
	expect(list.body).toMatchObject([{ pending: true, user: { email: recipient } }]);
	const verified = await verify(recipient, await sendCode(recipient));
	const senders = jest.mocked(globalThis.fetch).mock.calls
		.filter(([url]) => String(url) === "https://api.resend.com/emails")
		.map(([, options]) => JSON.parse(String(options?.body)).from);
	// Failed delivery, retry, explicit resend and sign-in code all use the same sender.
	expect(senders).toEqual(Array(4).fill(process.env.AUTH_EMAIL_FROM));
	const auth = "Bearer " + verified.body.token;
	await request(app).patch("/api/preferences").set("Authorization",auth).send({incoming:false}).expect(200);
	await open(auth).expect(404);
	await request(app).patch("/api/preferences").set("Authorization",auth).send({incoming:true}).expect(200);
	await open(auth).expect(204);
	await open(auth).expect(204);
	await request(app).get("/api/workspace/shared/" + note.id).set("Authorization", auth).expect(200);
	await request(app).delete(endpoint + "/" + verified.body.user.id).set("Authorization", ownerAuth).expect(204);
	await open(auth).expect(404);
});

test("shared notes enforce roles, serialize edits, and revoke access to voice memos", async () => {
	const owner = await seedUser(address("memo-owner"));
	const guest = await seedUser(address("memo-guest"));
	const ownerAuth = "Bearer " + sessionFor(owner);
	const guestAuth = "Bearer " + sessionFor(guest);
	const note = await prisma.notes.create({ data: { title: "Meeting", content: "<p>Original</p>", userId: owner.id } });
	const prefix = "/api/workspace/" + note.id;
	const shared = "/api/workspace/shared/" + note.id;
	const grant = (canEdit: boolean) => request(app).put(prefix + "/members").set("Authorization", ownerAuth).send({ email: guest.email, canEdit,includeAudio:true });
	const edit = (title: string) => request(app).patch(shared).set("Authorization", guestAuth)
		.send({ title, content: "<p>Updated</p>", expected_updated_at: note.updatedAt.toISOString() });
	const read = (path: string) => request(app).get(path).set("Authorization", guestAuth);
	const bytes = Buffer.from("OggS-test-voice-memo");
	const upload = (auth: string, body: Buffer) => request(app).post(prefix + "/memo").set("Authorization", auth).type("audio/ogg").send(body);

	await request(app).get(prefix + "/memo").expect(401);
	await read(shared).expect(404);
	await upload(ownerAuth, Buffer.from("wrong format")).expect(415);
	await upload(ownerAuth, Buffer.alloc(5 * 1024 * 1024 + 1)).expect(413);
	const { body: memo } = await upload(ownerAuth, bytes).expect(201);
	const download = prefix + "/memo/" + memo.id;
	await upload(ownerAuth, bytes).expect(409);
	await read(download).expect(404);
	await grant(false).expect(204);
	expect((await read("/api/workspace/shared").expect(200)).body).toMatchObject([{ canEdit: false, note: { id: note.id } }]);
	await read(shared).expect(200);
	await read(download).expect(200).expect("Content-Type", /audio\/ogg/);
	expect(Buffer.from((await prisma.voiceMemo.findUniqueOrThrow({ where: { id: memo.id } })).audio)).toEqual(bytes);
	await edit("Viewer change").expect(403);
	await upload(guestAuth, bytes).expect(404);
	await request(app).delete(download).set("Authorization", guestAuth).expect(404);
	await read(prefix + "/members").expect(404);
	await grant(true).expect(204);
	await request(app).patch(shared).set("Authorization", guestAuth)
		.send({ title: "Invalid", content: "", expected_updated_at: note.updatedAt.toISOString(), is_archived: true }).expect(400);
	const writes = await Promise.all([edit("One"), edit("Two")]);
	expect(writes.map(result => result.status).sort()).toEqual([200, 409]);
	expect(await prisma.noteVersion.count({ where: { noteId: note.id } })).toBe(1);
	await request(app).delete("/api/notes/" + note.id).set("Authorization", ownerAuth).expect(200);
	await read(shared).expect(404);
	await read(download).expect(404);
	await request(app).post("/api/notes/" + note.id + "/restore").set("Authorization", ownerAuth).expect(204);
	await read(download).expect(200);
	await request(app).delete(prefix + "/members/" + guest.id).set("Authorization", ownerAuth).expect(204);
	await read(shared).expect(404);
	await read(download).expect(404);
	await edit("Revoked change").expect(404);
	expect((await read("/api/workspace/shared")).body).toEqual([]);
	await request(app).delete(download).set("Authorization", ownerAuth).expect(204);
	expect(await prisma.voiceMemo.count({ where: { noteId: note.id } })).toBe(0);
});

test("verified passcodes create one account, cannot be replayed, and support server sign-out", async () => {
	const email = address("new");
	const code = await sendCode(email.toUpperCase());
	expect(await prisma.user.findUnique({ where: { email } })).toBeNull();

	const cooldown = await auth("email-code").send({ email });
	expect(cooldown.status).toBe(429);
	expect(Number(cooldown.headers["retry-after"])).toBeGreaterThan(0);

	const attempts = await Promise.all([verify(email, code), verify(email, code)]);
	expect(attempts.map(({ status }) => status).sort()).toEqual([200, 400]);
	expect(await prisma.user.count({ where: { email } })).toBe(1);
	const authenticated = attempts.find(({ status }) => status === 200)!;
	const token = authenticated.body.token as string;
	expect(authenticated.body.user).toMatchObject({ email });
	expect(authenticated.body.user).not.toHaveProperty("password");

	const revocationKey = "auth:revoked:" + createHash("sha256").update(token).digest("hex");
	redisKeys.add(revocationKey);
	const logout = await auth("logout").set("Authorization", "Bearer " + token);
	expect(logout.status).toBe(204);
	expect(await redis.ttl(revocationKey)).toBeGreaterThan(0);
	expect((await request(app).get("/api/notes").auth(token, { type: "bearer" })).status).toBe(401);
	const separateSession = sessionFor(authenticated.body.user);
	expect((await request(app).get("/api/notes").auth(separateSession, { type: "bearer" })).status).toBe(200);
});

test("Redis enforces expiry and a wrong-code attempt limit", async () => {
	const expiredEmail = address("expired");
	const expired = await sendCode(expiredEmail);
	await redis.pExpire(challengeKey(expiredEmail), 1);
	await delay(25);
	expect((await verify(expiredEmail, expired)).status).toBe(400);

	const wrongEmail = address("wrong");
	const code = await sendCode(wrongEmail);
	const wrong = code === "000000" ? "000001" : "000000";
	for (let attempt = 0; attempt < 5; attempt++) {
		expect((await verify(wrongEmail, wrong)).status).toBe(400);
	}
	expect((await verify(wrongEmail, code)).status).toBe(400);
});

test("a failed resend preserves the previous code and never creates an account on delivery alone", async () => {
	const email = address("provider");
	const code = await sendCode(email);
	await redis.del(challengeKey(email) + ":cooldown");
	deliveryStatus = 503;

	expect((await auth("email-code").send({ email })).status).toBe(503);
	expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
	expect((await verify(email, code)).status).toBe(200);
});

test("concurrent first Google sign-ins create one linked account", async () => {
	const email = address("google-first", "gmail.com");
	const sub = run + "-first";
	googleProfile = { sub, email, email_verified: true };
	const signIn = () => auth("google").send({ accessToken: "integration-provider-token" }).expect(200);
	const [first, second] = await Promise.all([signIn(), signIn()]);
	expect(first.body.user.id).toBe(second.body.user.id);
	expect(await prisma.user.findUnique({ where: { googleId: sub } })).toMatchObject({ id: first.body.user.id, email });
});

test("Google preserves a returning subject and rejects conflicting or untrusted links", async () => {
	const email = address("google", "gmail.com");
	const existing = await seedUser(email);
	const subject = run + "-subject";
	googleProfile = { sub: subject, email, email_verified: true };

	const signIn = () => auth("google").send({ accessToken: "integration-provider-token" });
	expect((await signIn()).body.user.id).toBe(existing.id);
	expect((await prisma.user.findUnique({ where: { id: existing.id } }))?.googleId).toBe(subject);

	googleProfile.email = address("new-google", "gmail.com");
	expect((await signIn()).body.user.id).toBe(existing.id);
	expect(await prisma.user.findUnique({ where: { email: googleProfile.email } })).toBeNull();

	googleProfile = { sub: run + "-other", email, email_verified: true };
	expect((await signIn()).status).toBe(409);
	googleProfile = { sub: run + "-external", email: address("external"), email_verified: true };
	expect((await signIn()).status).toBe(400);
	googleProfile = { sub: run + "-unverified", email, email_verified: false };
	expect((await signIn()).status).toBe(400);
	googleStatus = 503;
	expect((await signIn()).status).toBe(503);
});

test("note and folder APIs isolate accounts, including pre-existing foreign relations", async () => {
	const owner = await seedUser(address("owner"));
	const other = await seedUser(address("other"));
	const ownerToken = sessionFor(owner);
	const otherToken = sessionFor(other);
	const asOwner = (path: string) => request(app).post(path).auth(ownerToken, { type: "bearer" });
	const ownerFolder = await prisma.folder.create({ data: { name: "My folder", userId: owner.id } });
	const foreignFolder = await prisma.folder.create({ data: { name: "Other folder", userId: other.id } });
	const foreignTag = await prisma.tags.create({ data: { name: "Other tag", userId: other.id } });

	const created = await asOwner("/api/notes").send({ title: "Private", folder_id: ownerFolder.id });
	expect(created.status).toBe(201);
	const noteId = created.body.id as string;

	for (const relation of [{ folder_id: foreignFolder.id }, { tag_ids: [foreignTag.id] }]) {
		const post = await asOwner("/api/notes").send({ title: "Unauthorized relationship", ...relation });
		const patch = await request(app).patch("/api/notes/" + noteId)
			.auth(ownerToken, { type: "bearer" })
			.send(relation);
		expect(post.status).toBe(400);
		expect(patch.status).toBe(400);
	}
	const note = await prisma.notes.update({
		where: { id: noteId },
		data: {
			folderId: foreignFolder.id,
			noteTags: { create: { tagId: foreignTag.id } },
		},
	});
	const folder = await request(app).get("/api/folders/" + foreignFolder.id)
		.auth(otherToken, { type: "bearer" });
	expect(folder.body).toMatchObject({ noteCount: 0, notes: [] });
	const direct = (token: string) => request(app).get("/api/notes/" + note.id).auth(token, { type: "bearer" });
	expect((await direct(otherToken)).status).toBe(404);
	expect((await direct(ownerToken)).body).toMatchObject({ folderId: null, tags: [] });
});
