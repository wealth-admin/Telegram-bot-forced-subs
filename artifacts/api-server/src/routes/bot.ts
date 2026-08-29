import { Router, type IRouter } from "express";
import { count, eq, sum } from "drizzle-orm";
import { db, botSettingsTable, videoLinksTable } from "@workspace/db";
import {
  CheckChannelResponse,
  GetBotStatusResponse,
  GetSettingsResponse,
  UpdateSettingsBody,
  UpdateSettingsResponse,
} from "@workspace/api-zod";
import { getOrCreateSettings } from "../lib/auth";
import {
  checkTelegramChannels,
  getBotIdentity,
  getCachedBotUsername,
  isPolling,
  startTelegramPolling,
} from "../lib/telegram";

const router: IRouter = Router();

router.get("/settings", async (_req, res): Promise<void> => {
  const settings = await getOrCreateSettings();
  res.json(GetSettingsResponse.parse(settings));
});

router.put("/settings", async (req, res): Promise<void> => {
  const parsed = UpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const current = await getOrCreateSettings();
  const [updated] = await db
    .update(botSettingsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(botSettingsTable.id, current.id))
    .returning();
  await startTelegramPolling();
  res.json(UpdateSettingsResponse.parse(updated));
});

router.get("/bot/status", async (_req, res): Promise<void> => {
  const settings = await getOrCreateSettings();
  let username = getCachedBotUsername();
  if (!username && process.env.TELEGRAM_BOT_TOKEN) {
    try {
      username = (await getBotIdentity()).username;
    } catch {
      username = null;
    }
  }
  const [{ videoCount }] = await db
    .select({ videoCount: count() })
    .from(videoLinksTable);
  const [{ unlockedCount }] = await db
    .select({ unlockedCount: sum(videoLinksTable.unlocks) })
    .from(videoLinksTable);
  const configured = Boolean(
    process.env.TELEGRAM_BOT_TOKEN &&
      username &&
      settings.gateChannel &&
      settings.sourceChannel &&
      settings.gateJoinLink &&
      settings.sourceChannelLink,
  );
  res.json(
    GetBotStatusResponse.parse({
      configured,
      botUsername: username,
      gateChannel: settings.gateChannel,
      sourceChannel: settings.sourceChannel,
      polling: isPolling(),
      videoCount: Number(videoCount),
      unlockedCount: Number(unlockedCount ?? 0),
    }),
  );
});

router.post("/bot/check-channel", async (_req, res): Promise<void> => {
  const result = await checkTelegramChannels();
  res.json(CheckChannelResponse.parse(result));
});

export default router;