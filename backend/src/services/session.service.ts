import { createHash, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import redisClient from "../config/redis";
import { HttpError } from "../lib/httpError";

interface SessionUser {
	name?: string | null;
	id: string;
	email: string;
	createdAt: Date;
}

interface SessionClaims {
	iat: number;
	issuedMs?: number;
	id: string;
	email: string;
	exp: number;
}

const unavailable = () => new HttpError(503, "Sign-in is temporarily unavailable. Try again.");

export const issueSession = (user: SessionUser) => {
	const secret = process.env.JWT_SECRET;
	if (!secret || !redisClient.isReady) throw unavailable();

	const token = jwt.sign({ id: user.id, email: user.email, issuedMs: Date.now() }, secret, {
		algorithm: "HS256",
		jwtid: randomUUID(),
		expiresIn: (process.env.JWT_EXPIRES_IN ?? "7d") as jwt.SignOptions["expiresIn"],
	});

	return { user: { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt }, token };
};

export const readSession = (token: string): SessionClaims | null => {
	const secret = process.env.JWT_SECRET;
	if (!secret) throw unavailable();

	try {
		const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });

		if (
			typeof decoded === "object" &&
			typeof decoded.id === "string" &&
			typeof decoded.email === "string" &&
			typeof decoded.exp === "number" && typeof decoded.iat === "number"
		) {
			return { id: decoded.id, email: decoded.email, exp: decoded.exp, iat: decoded.iat, issuedMs: decoded.issuedMs };
		}
	} catch {
		return null;
	}
	return null;
};

export const sessionId = (token: string) => createHash("sha256").update(token).digest("hex");
const devices = (id:string) => "auth:devices:"+id;
type Device = { device:string; expires:number; started:number };

function deviceName(agent:string) {
 const browser = /Edg/.test(agent)?"Edge":/Firefox|FxiOS/.test(agent)?"Firefox":/Chrome|CriOS/.test(agent)?"Chrome":/Safari/.test(agent)?"Safari":"Browser";
 const os = /Android/.test(agent)?"Android":/iPhone|iPad/.test(agent)?"iOS":/Windows/.test(agent)?"Windows":/Macintosh/.test(agent)?"macOS":/Linux/.test(agent)?"Linux":"unknown device";
 return browser+" on "+os;
}

// Record newly issued sessions and discover older tokens on their next request.
// The cutoff also covers pre-upgrade sessions that have never been observed.
export async function registerSession(token:string, agent="", claims=readSession(token)) {
 if (!claims || !redisClient.isReady) throw unavailable();
 const info:Device={device:deviceName(agent),started:claims.issuedMs??claims.iat*1000,expires:claims.exp};
 const id=sessionId(token);
 try {
  const ok=await redisClient.eval(`
   local cutoff=redis.call('HGET',KEYS[1],'cutoff')
   if cutoff and tonumber(ARGV[1])<=tonumber(cutoff) then return 0 end
   if redis.call('EXISTS',KEYS[2])==1 then return 0 end
   redis.call('HSETNX',KEYS[1],ARGV[2],ARGV[3])
   if not cutoff and redis.call('TTL',KEYS[1])<tonumber(ARGV[4]) then redis.call('EXPIRE',KEYS[1],ARGV[4]) end
   return 1`,{keys:[devices(claims.id),"auth:revoked:"+id],arguments:[String(info.started),id,JSON.stringify(info),String(Math.max(1,claims.exp-Math.floor(Date.now()/1000)))]});
  return ok===1;
 } catch {throw unavailable();}
}

export async function listDevices(userId:string,token:string) {
 const key=devices(userId);
 const entries=await redisClient.hGetAll(key);
 const active=[];
 const expired=[];
 for(const [id,data] of Object.entries(entries)){
  if(id==="cutoff") continue;
  const info=JSON.parse(data) as Device;
  if(info.expires*1000<=Date.now()) expired.push(id);
  else active.push({...info,id,current:id===sessionId(token)});
 }
 if(expired.length) await redisClient.hDel(key,expired);
 return active.sort((a,b)=>b.started-a.started);
}

export async function signOutDevice(userId:string,id:string) {
 const key=devices(userId);
 const stored=await redisClient.hGet(key,id);
 if(!stored) return;
 const {expires}=JSON.parse(stored) as Device;
 await redisClient.multi().setEx("auth:revoked:"+id,Math.max(1,expires-Math.floor(Date.now()/1000)),"1").hDel(key,id).exec();
}

export async function signOutEverywhere(userId:string) {
 const key=devices(userId);
 await redisClient.multi().del(key).hSet(key,"cutoff",String(Date.now())).exec();
}

export const revokeSession = async (token: string, expiresAt: number) => {
	if (!redisClient.isReady) throw unavailable();
	const ttl = expiresAt - Math.floor(Date.now() / 1000);
	if (ttl <= 0) return;

	try {
		const session=readSession(token);
		await redisClient.setEx("auth:revoked:"+sessionId(token), ttl, "1");
		if(session) await redisClient.hDel(devices(session.id),sessionId(token));
	} catch {
		throw unavailable();
	}
};
