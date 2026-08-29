import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, botSettingsTable, videoLinksTable } from "@workspace/db";
import { logger } from "./logger";

type TelegramUser = {
  id: number;
  first_name?: string;
  username?: string;
};

type TelegramMessage = {
  message_id: number;
  chat: { id: number | string; type: string };
  from?: TelegramUser;
  text?: string;
};

type TelegramCallbackQuery = {
  id: string;
  from: TelegramUser;
  data?: string;
  message?: TelegramMessage;
};

type TelegramUpdate = {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
};

type TelegramMember = {
  status: "creator" | "administrator" | "member" | "restricted" | "left" | "kicked";
  is_member?: boolean;
};

type TelegramApiResponse<T> = {
  ok: boolean;
  result?: T;
  description?: string;
};

let polling = false;
let botId: number | null = null;
let botUsername: string | null = null;

function token(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
}

async function telegramCall<T>(
  method: string,
  payload?: Record<string, unknown>,
): Promise<T> {
  const botToken = token();
  if (!botToken) throw new Error("TELEGRAM_BOT_TOKEN is not configured");

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/${method}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload ?? {}),
      signal: AbortSignal.timeout(35_000),
    },
  );
  const data = (await response.json()) as TelegramApiResponse<T>;
  if (!response.ok || !data.ok) {
    throw new Error(data.description ?? `Telegram ${method} failed`);
  }
  return data.result as T;
}

export function normalizeChatRef(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("@") || trimmed.startsWith("-")) return trimmed;
  return `@${trimmed}`;
}

export async function getBotIdentity(): Promise<{
  id: number;
  username: string;
}> {
  const me = await telegramCall<TelegramUser>("getMe");
  if (!me.username) throw new Error("Your bot does not have a username yet");
  botId = me.id;
  botUsername = me.username;
  return { id: me.id, username: me.username };
}

export function getCachedBotUsername(): string | null {
  return botUsername;
}

export function isPolling(): boolean {
  return polling;
}

async function currentSettings() {
  const [settings] = await db
    .select()
    .from(botSettingsTable)
    .orderBy(botSettingsTable.id)
    .limit(1);
  return settings;
}

function isConfigured(settings: Awaited<ReturnType<typeof currentSettings>>) {
  return Boolean(
    settings?.gateChannel &&
      settings.gateJoinLink &&
      settings.sourceChannel &&
      settings.sourceChannelLink,
  );
}

async function sendJoinPrompt(
  chatId: number | string,
  videoTitle?: string,
): Promise<void> {
  const settings = await currentSettings();
  if (!settings?.gateJoinLink) {
    await telegramCall("sendMessage", {
      chat_id: chatId,
      text: "Admin ekhono required channel setup korenni.",
    });
    return;
  }

  const title = videoTitle ? `“${videoTitle}” video` : "ei video";
  await telegramCall("sendMessage", {
    chat_id: chatId,
    text: [settings.gatePromptText?.trim(), `Join korar por “Joined — Verify” button-e tap korun, tahole ${title} ekhanei chole ashbe.`]
      .filter(Boolean)
      .join("\n\n"),
    reply_markup: {
      inline_keyboard: [
        [{ text: "Join required channel", url: settings.gateJoinLink }],
        [{ text: "Joined — Verify", callback_data: "verify_pending" }],
      ],
    },
  });
}

async function sendVideoPrompt(
  chatId: number | string,
  slug: string,
): Promise<void> {
  const [video] = await db
    .select()
    .from(videoLinksTable)
    .where(eq(videoLinksTable.slug, slug))
    .limit(1);
  if (!video) {
    await telegramCall("sendMessage", {
      chat_id: chatId,
      text: "Ei video link-ta ar available nei.",
    });
    return;
  }

  const settings = await currentSettings();
  if (!settings?.gateChannel) {
    await telegramCall("sendMessage", {
      chat_id: chatId,
      text: "Bot setup ekhono complete hoyni.",
    });
    return;
  }

  await telegramCall("sendMessage", {
    chat_id: chatId,
    text: [settings.gatePromptText?.trim(), `🎬 ${video.title}`]
      .filter(Boolean)
      .join("\n\n"),
    reply_markup: {
      inline_keyboard: [
        [{ text: "Join required channel", url: settings.gateJoinLink ?? "" }],
        [{ text: "Joined — Verify", callback_data: `verify:${video.slug}` }],
      ],
    },
  });
}

async function handleStart(message: TelegramMessage): Promise<void> {
  const chatId = message.chat.id;
  const parameter = message.text?.split(/\s+/)[1];
  if (parameter?.startsWith("video_")) {
    await sendVideoPrompt(chatId, parameter.slice("video_".length));
    return;
  }
  await telegramCall("sendMessage", {
    chat_id: chatId,
    text: "Welcome. Channel post-er bot link diye ekhane ashle required channel join kore video unlock korte parben.",
  });
}

async function verifyMembership(
  query: TelegramCallbackQuery,
  slug: string,
): Promise<void> {
  const settings = await currentSettings();
  if (!settings?.gateChannel) {
    await telegramCall("answerCallbackQuery", {
      callback_query_id: query.id,
      text: "Bot setup ekhono complete hoyni.",
      show_alert: true,
    });
    return;
  }

  let member: TelegramMember;
  try {
    member = await telegramCall<TelegramMember>("getChatMember", {
      chat_id: normalizeChatRef(settings.gateChannel),
      user_id: query.from.id,
    });
  } catch (error) {
    logger.error({ err: error }, "Telegram membership check failed");
    await telegramCall("answerCallbackQuery", {
      callback_query_id: query.id,
      text: "Membership check kora jacche na. Bot-ke required channel-e admin korun.",
      show_alert: true,
    });
    return;
  }

  const joined =
    member.status === "creator" ||
    member.status === "administrator" ||
    member.status === "member" ||
    (member.status === "restricted" && member.is_member === true);

  if (!joined) {
    await telegramCall("answerCallbackQuery", {
      callback_query_id: query.id,
      text: "Age channel-e join korun, tarpor abar Verify chapun.",
      show_alert: true,
    });
    return;
  }

  const [video] = await db
    .select()
    .from(videoLinksTable)
    .where(eq(videoLinksTable.slug, slug))
    .limit(1);
  if (!video) {
    await telegramCall("answerCallbackQuery", {
      callback_query_id: query.id,
      text: "Video link-ta ar available nei.",
      show_alert: true,
    });
    return;
  }

  try {
    await telegramCall("copyMessage", {
      chat_id: query.from.id,
      from_chat_id: normalizeChatRef(video.sourceChannel),
      message_id: video.sourceMessageId,
    });
    await db
      .update(videoLinksTable)
      .set({ unlocks: video.unlocks + 1 })
      .where(eq(videoLinksTable.id, video.id));
    await telegramCall("answerCallbackQuery", {
      callback_query_id: query.id,
      text: "Verified. Video unlocked.",
    });
  } catch (error) {
    logger.error({ err: error, videoId: video.id }, "Telegram video copy failed");
    await telegramCall("answerCallbackQuery", {
      callback_query_id: query.id,
      text: "Video pathano jayni. Source channel-e bot-ke admin kore abar try korun.",
      show_alert: true,
    });
  }
}

async function handleUpdate(update: TelegramUpdate): Promise<void> {
  if (update.message?.text?.startsWith("/start")) {
    await handleStart(update.message);
    return;
  }
  const query = update.callback_query;
  if (!query?.data) return;
  if (query.data === "verify_pending") {
    await telegramCall("answerCallbackQuery", {
      callback_query_id: query.id,
      text: "Channel post-er video link diye bot-e asun, tahole kon video unlock hobe bujhte parbo.",
      show_alert: true,
    });
    return;
  }
  if (query.data.startsWith("verify:")) {
    await verifyMembership(query, query.data.slice("verify:".length));
  }
}

async function pollLoop(): Promise<void> {
  let offset = 0;
  try {
    await telegramCall("deleteWebhook", { drop_pending_updates: false });
    const identity = await getBotIdentity();
    logger.info({ username: identity.username }, "Telegram bot polling started");
  } catch (error) {
    logger.error({ err: error }, "Telegram bot could not start");
  }

  while (polling) {
    try {
      const updates = await telegramCall<TelegramUpdate[]>("getUpdates", {
        offset,
        timeout: 25,
        allowed_updates: ["message", "callback_query"],
      });
      for (const update of updates ?? []) {
        offset = update.update_id + 1;
        try {
          await handleUpdate(update);
        } catch (error) {
          logger.error({ err: error, updateId: update.update_id }, "Telegram update failed");
        }
      }
    } catch (error) {
      logger.error({ err: error }, "Telegram polling request failed");
      await new Promise((resolve) => setTimeout(resolve, 4_000));
    }
  }
}

export async function startTelegramPolling(): Promise<void> {
  if (polling || !token()) return;
  const settings = await currentSettings();
  if (!isConfigured(settings)) return;
  polling = true;
  void pollLoop();
}

export async function checkTelegramChannels(): Promise<{
  success: boolean;
  botUsername: string | null;
  gateChannel: string | null;
  sourceChannel: string | null;
  gateAccess: boolean;
  sourceAccess: boolean;
  message: string;
}> {
  const settings = await currentSettings();
  const base = {
    success: false,
    botUsername: null as string | null,
    gateChannel: settings?.gateChannel ?? null,
    sourceChannel: settings?.sourceChannel ?? null,
    gateAccess: false,
    sourceAccess: false,
    message: "",
  };
  if (!token()) {
    return { ...base, message: "TELEGRAM_BOT_TOKEN configure kora hoyni." };
  }
  try {
    const identity = await getBotIdentity();
    base.botUsername = identity.username;
    if (!settings?.gateChannel || !settings.sourceChannel) {
      return { ...base, message: "Age required channel ebong source channel save korun." };
    }
    for (const channel of [settings.gateChannel, settings.sourceChannel]) {
      await telegramCall("getChat", { chat_id: normalizeChatRef(channel) });
    }
    const [gateMember, sourceMember] = await Promise.all([
      telegramCall<TelegramMember>("getChatMember", {
        chat_id: normalizeChatRef(settings.gateChannel),
        user_id: identity.id,
      }),
      telegramCall<TelegramMember>("getChatMember", {
        chat_id: normalizeChatRef(settings.sourceChannel),
        user_id: identity.id,
      }),
    ]);
    base.gateAccess =
      gateMember.status === "administrator" || gateMember.status === "creator";
    base.sourceAccess =
      sourceMember.status === "administrator" || sourceMember.status === "creator";
    base.success = base.gateAccess && base.sourceAccess;
    base.message =
      base.gateAccess && base.sourceAccess
        ? "Duita channel-e bot access thik ache."
        : "Duita channel-e bot-ke admin kore nin, tahole membership check ebong video copy kaj korbe.";
    return base;
  } catch (error) {
    logger.error({ err: error }, "Telegram channel check failed");
    return {
      ...base,
      message: error instanceof Error ? error.message : "Telegram channel check failed",
    };
  }
}

export function makeVideoSlug(): string {
  return `v${Date.now().toString(36)}${randomUUID().replaceAll("-", "").slice(0, 8)}`;
}