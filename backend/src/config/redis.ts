import { createClient } from "redis";

const redisUrl = process.env.REDIS_URL;
const redisClient = createClient({
	url: redisUrl,
	disableOfflineQueue: true,
	socket: {
		connectTimeout: 3_000,
		reconnectStrategy: (retries) => Math.min(100 * 2 ** retries, 5_000),
	},
	commandOptions: { timeout: 3_000, rejectInFlight: true },
});

redisClient.on("error", (error) => console.error("[Redis]", error.message));

if (redisUrl) {
	void redisClient.connect().catch(() => console.error("[Redis] Connection failed."));
}

export default redisClient;
