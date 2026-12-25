import { and, eq, inArray, lt, or, sql } from "drizzle-orm";
import { randomInt, randomUUID } from "crypto";
import type { Request } from "express";
import { SignJWT, jwtVerify } from "jose";
import {
  aiChatHistory, aiConversations, blockedWebsites, directMessages, flashCardDecks, flashCards, friends,
  notifications, postLikes, studyGroupPostLikes, studyMaterials, studySchedules, studySessions,
  userActivities, userAIKnowledge, userBadges, userChallenges, userProfiles, userSettings, users,
  type User,
} from "../drizzle/schema";
import { GUEST_DAYS, GUEST_LOGIN_METHOD, isGuest } from "@shared/guest";
import { createOrUpdateUserProfile, db, getUserByOpenId, getUserProfile, upsertUserSettings } from "./db";
import { ENV } from "./_core/env";
import { awardXP } from "./progression";

const DAY_MS = 24 * 60 * 60 * 1000;
export const GUEST_SESSION_MS = GUEST_DAYS * DAY_MS;

const HOUR_MS = 60 * 60 * 1000;
const MAX_NEW_GUESTS_PER_HOUR = 40;
const recentGuests = new Map<string, number[]>();

/** Stops a script from filling the database with guests. High enough for a classroom on one network. */
export function canCreateGuest(req: Request): boolean {
  const forwarded = req.headers["x-forwarded-for"];
  const address = String(forwarded ?? req.socket.remoteAddress ?? "").split(",")[0].trim();
  const now = Date.now();
  recentGuests.forEach((times, key) => {
    if (now - times[times.length - 1] > HOUR_MS) recentGuests.delete(key);
  });
  const times = (recentGuests.get(address) ?? []).filter(time => now - time < HOUR_MS);
  if (times.length >= MAX_NEW_GUESTS_PER_HOUR) return false;
  recentGuests.set(address, [...times, now]);
  return true;
}

export async function createGuest(): Promise<User> {
  const id = randomUUID();
  const [guest] = await db.insert(users).values({
    openId: `guest_${id}`,
    username: `guest_${id.slice(0, 13)}`,
    name: `Guest ${randomInt(1000, 10000)}`,
    loginMethod: GUEST_LOGIN_METHOD,
  }).returning();
  await createOrUpdateUserProfile(guest.id, { xp: 0, level: 1, streak: 0 });
  await upsertUserSettings(guest.id, { aiTone: "friendly", aiLanguage: "bilingual" });
  return guest;
}

/** The email's first part, with a number added when another account already has it. */
export async function findFreeUsername(email: string): Promise<string> {
  const base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 80) || "user";
  for (let name = base; ; name = `${base}${randomInt(100, 100000)}`) {
    const taken = await db.select({ id: users.id }).from(users).where(eq(users.username, name)).limit(1);
    if (taken.length === 0) return name;
  }
}

/** Turns the guest's own row into a real account, so everything they did stays with them. */
export async function upgradeGuest(
  guest: User,
  account: { openId: string; email: string; name: string | null; loginMethod: string; password?: string | null }
): Promise<User | undefined> {
  const username = await findFreeUsername(account.email);
  const now = new Date().toISOString();
  const [user] = await db.update(users)
    .set({ ...account, username, updatedAt: now, lastSignedIn: now })
    .where(and(eq(users.id, guest.id), eq(users.loginMethod, GUEST_LOGIN_METHOD)))
    .returning();
  return user;
}

const removeGuestRows = (guestId: number) => [
  db.delete(flashCards).where(inArray(flashCards.deckId,
    db.select({ id: flashCardDecks.id }).from(flashCardDecks).where(eq(flashCardDecks.userId, guestId)))),
  db.delete(flashCardDecks).where(eq(flashCardDecks.userId, guestId)),
  db.delete(aiChatHistory).where(eq(aiChatHistory.userId, guestId)),
  db.delete(aiConversations).where(eq(aiConversations.userId, guestId)),
  db.delete(userAIKnowledge).where(eq(userAIKnowledge.userId, guestId)),
  db.delete(studySchedules).where(eq(studySchedules.userId, guestId)),
  db.delete(studySessions).where(eq(studySessions.userId, guestId)),
  db.delete(studyMaterials).where(eq(studyMaterials.userId, guestId)),
  db.delete(blockedWebsites).where(eq(blockedWebsites.userId, guestId)),
  db.delete(postLikes).where(eq(postLikes.userId, guestId)),
  db.delete(studyGroupPostLikes).where(eq(studyGroupPostLikes.userId, guestId)),
  db.delete(notifications).where(or(eq(notifications.userId, guestId), eq(notifications.fromUserId, guestId))),
  db.delete(friends).where(or(eq(friends.userId, guestId), eq(friends.friendId, guestId))),
  db.delete(directMessages).where(or(eq(directMessages.senderId, guestId), eq(directMessages.receiverId, guestId))),
  db.delete(userActivities).where(eq(userActivities.userId, guestId)),
  db.delete(userBadges).where(eq(userBadges.userId, guestId)),
  db.delete(userChallenges).where(eq(userChallenges.userId, guestId)),
  db.delete(userSettings).where(eq(userSettings.userId, guestId)),
  db.delete(userProfiles).where(eq(userProfiles.userId, guestId)),
  db.delete(users).where(and(eq(users.id, guestId), eq(users.loginMethod, GUEST_LOGIN_METHOD))),
] as const;

/** For a guest who signs in to an account they already had: moves their work and XP there, then removes the guest. */
export async function mergeGuest(guest: User, userId: number): Promise<void> {
  if (!isGuest(guest) || guest.id === userId) return;
  // Signing in matters more than the guest's work, so a failure here must not stop it.
  await moveGuestWork(guest, userId).catch(error => console.error("[Guest] Merge failed", guest.id, error));
}

async function moveGuestWork(guest: User, userId: number): Promise<void> {
  const guestXp = (await getUserProfile(guest.id))?.xp ?? 0;
  const mine = { userId };
  await db.batch([
    db.update(studyMaterials).set(mine).where(eq(studyMaterials.userId, guest.id)),
    db.update(studySchedules).set(mine).where(eq(studySchedules.userId, guest.id)),
    db.update(studySessions).set(mine).where(eq(studySessions.userId, guest.id)),
    db.update(flashCardDecks).set(mine).where(eq(flashCardDecks.userId, guest.id)),
    db.update(aiConversations).set(mine).where(eq(aiConversations.userId, guest.id)),
    db.update(aiChatHistory).set(mine).where(eq(aiChatHistory.userId, guest.id)),
    db.update(userAIKnowledge).set(mine).where(eq(userAIKnowledge.userId, guest.id)),
    db.update(blockedWebsites).set(mine).where(eq(blockedWebsites.userId, guest.id)),
    db.update(userBadges).set(mine).where(eq(userBadges.userId, guest.id)),
    ...removeGuestRows(guest.id),
  ]);
  if (guestXp > 0) await awardXP(userId, guestXp, "Progress from your guest visit");
}

/** Removes guests whose sign-in has run out, so nobody can still open them. */
export async function removeExpiredGuests(): Promise<void> {
  const cutoff = new Date(Date.now() - GUEST_SESSION_MS - DAY_MS).toISOString();
  const expired = await db.select({ id: users.id }).from(users)
    .where(and(
      eq(users.loginMethod, GUEST_LOGIN_METHOD),
      lt(users.lastSignedIn, cutoff),
      lt(users.createdAt, cutoff),
      sql`${users.email} is null`,
    ))
    .limit(20);
  for (const { id } of expired) await db.batch(removeGuestRows(id));
}

const linkKey = () => new TextEncoder().encode(ENV.cookieSecret);

/** Google returns to the back end's own address, where the guest's cookie isn't sent, so the guest travels in Google's state. */
export const signGuestLink = (guest: User) =>
  new SignJWT({ guest: guest.openId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("15m")
    .sign(linkKey());

export async function readGuestLink(state: string | undefined): Promise<User | null> {
  if (!state) return null;
  try {
    const { payload } = await jwtVerify(state, linkKey(), { algorithms: ["HS256"] });
    const user = typeof payload.guest === "string" ? await getUserByOpenId(payload.guest) : undefined;
    return user && isGuest(user) ? user : null;
  } catch {
    return null;
  }
}
