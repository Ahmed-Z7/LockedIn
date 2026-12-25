import { createHmac, timingSafeEqual } from "crypto";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { db } from "./db";
import { ENV } from "./_core/env";
import { studyGroupMembers, studyGroupPosts } from "../drizzle/schema";

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export async function isGroupMember(groupId: number, userId: number): Promise<boolean> {
  const [member] = await db.select({ id: studyGroupMembers.id }).from(studyGroupMembers).where(and(
    eq(studyGroupMembers.groupId, groupId),
    eq(studyGroupMembers.userId, userId),
    eq(studyGroupMembers.status, "approved")
  )).limit(1);
  return !!member;
}

export async function requireGroupMember(groupId: number, userId: number) {
  if (!(await isGroupMember(groupId, userId))) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Only members of this group can do that" });
  }
}

/** Returns the post, after checking that the user belongs to its group. */
export async function requireGroupPost(postId: number, userId: number) {
  const [post] = await db.select().from(studyGroupPosts).where(eq(studyGroupPosts.id, postId));
  if (!post) throw new TRPCError({ code: "NOT_FOUND" });
  await requireGroupMember(post.groupId, userId);
  return post;
}

function signInvite(groupId: number, expiresAt: number): string {
  if (!ENV.cookieSecret) throw new Error("JWT_SECRET is not configured");
  return createHmac("sha256", ENV.cookieSecret).update(`group-invite:${groupId}:${expiresAt}`).digest("base64url");
}

/** Invites are signed rather than stored, so they need no table. Each works for a week. */
export function createInviteToken(groupId: number): string {
  const expiresAt = Date.now() + INVITE_LIFETIME_MS;
  return `${expiresAt}.${signInvite(groupId, expiresAt)}`;
}

export function isValidInviteToken(groupId: number, token: string): boolean {
  const [expires, signature] = token.split(".");
  const expiresAt = Number(expires);
  if (!signature || !Number.isSafeInteger(expiresAt) || expiresAt < Date.now()) return false;
  const expected = Buffer.from(signInvite(groupId, expiresAt));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
