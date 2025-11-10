import IORedis from "ioredis";

const REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

declare global {
  // eslint-disable-next-line no-var
  var __smartpanelRedis: IORedis | undefined;
}

export function getRedisConnection() {
  if (!global.__smartpanelRedis) {
    global.__smartpanelRedis = new IORedis(REDIS_URL, {
      maxRetriesPerRequest: 2,
    });
  }

  return global.__smartpanelRedis;
}



