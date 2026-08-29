import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, botSettingsTable, videoLinksTable } from "@workspace/db";
import {
  CreateVideoBody,
  CreateVideoResponse,
  DeleteVideoParams,
  GetVideosResponse,
} from "@workspace/api-zod";
import {
  getBotIdentity,
  makeVideoSlug,
  startTelegramPolling,
} from "../lib/telegram";

const router: IRouter = Router();

router.get("/videos", async (_req, res): Promise<void> => {
  const videos = await db
    .select()
    .from(videoLinksTable)
    .orderBy(desc(videoLinksTable.createdAt));
  res.json(GetVideosResponse.parse(videos));
});

router.post("/videos", async (req, res): Promise<void> => {
  const parsed = CreateVideoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [settings] = await db
    .select()
    .from(botSettingsTable)
    .orderBy(botSettingsTable.id)
    .limit(1);
  if (!settings?.sourceChannel) {
    res.status(400).json({ error: "Age source channel setup korun." });
    return;
  }
  let identity;
  try {
    identity = await getBotIdentity();
  } catch (error) {
    res.status(400).json({
      error:
        error instanceof Error ? error.message : "Telegram bot available noy.",
    });
    return;
  }
  const slug = makeVideoSlug();
  const [video] = await db
    .insert(videoLinksTable)
    .values({
      slug,
      title: parsed.data.title.trim(),
      sourceMessageId: parsed.data.sourceMessageId,
      sourceChannel: settings.sourceChannel,
      botLink: `https://t.me/${identity.username}?start=video_${slug}`,
    })
    .returning();
  await startTelegramPolling();
  res.status(201).json(CreateVideoResponse.parse(video));
});

router.delete("/videos/:id", async (req, res): Promise<void> => {
  const parsed = DeleteVideoParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [deleted] = await db
    .delete(videoLinksTable)
    .where(eq(videoLinksTable.id, parsed.data.id))
    .returning();
  if (!deleted) {
    res.status(404).json({ error: "Video link not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;