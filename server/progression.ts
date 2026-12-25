import { db, ensureUserProfile } from "./db";
import { userProfiles, userActivities, userBadges } from "../drizzle/schema";
import { eq, and, lt, isNull, sql } from "drizzle-orm";

export function getLevelTitle(level: number): string {
  if (level >= 20) return "Deep Work Master";
  if (level >= 10) return "Discipline Builder";
  if (level >= 5) return "Focused Beginner";
  return "Fresh Initiate";
}

// XP Required for level N = XP for Level N-1 + (N * 50)
// 1->2: 100, 2->3: 250, 3->4: 450, 4->5: 700
function getXPForLevel(level: number): number {
  let total = 0;
  for (let i = 2; i <= level; i++) total += i * 50;
  return total;
}

export async function awardXP(userId: number, amount: number, reason: string) {
  await ensureUserProfile(userId);

  const [profile] = await db.update(userProfiles)
    .set({ xp: sql`${userProfiles.xp} + ${amount}`, updatedAt: new Date().toISOString() })
    .where(eq(userProfiles.userId, userId))
    .returning();
  if (!profile) return;

  let newLevel = profile.level;
  while (profile.xp >= getXPForLevel(newLevel + 1)) newLevel++;

  if (newLevel > profile.level) {
    // The level condition keeps two rewards landing together from logging the same level twice
    const raised = await db.update(userProfiles)
      .set({ level: newLevel })
      .where(and(eq(userProfiles.userId, userId), lt(userProfiles.level, newLevel)))
      .returning({ id: userProfiles.id });
    if (raised.length > 0) {
      for (let level = profile.level + 1; level <= newLevel; level++) {
        await db.insert(userActivities).values({
          userId,
          type: "level_up",
          description: `Reached Level ${level}: ${getLevelTitle(level)}!`,
          xpGain: 0,
          createdAt: new Date().toISOString()
        });
      }
    }
  }

  await db.insert(userActivities).values({
    userId,
    type: "xp_gain",
    description: reason,
    xpGain: amount,
    createdAt: new Date().toISOString()
  });

  return { newXP: profile.xp, newLevel, leveledUp: newLevel > profile.level };
}

// Streak days turn over at midnight in Egypt, where the students are, not at the server's midnight
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });

function dayNumber(date: Date): number {
  return Date.parse(`${dayFormat.format(date)}T00:00:00Z`) / 86_400_000;
}

// Timestamps are stored in UTC without a zone, so "2026-12-25 03:00:00" has to be read as UTC
function parseDbTime(value: string): Date {
  const iso = value.replace(" ", "T");
  return new Date(/(Z|[+-]\d{2}(:?\d{2})?)$/.test(iso) ? iso : `${iso}Z`);
}

export function nextStreak(streak: number, lastActive: Date, now: Date): number {
  const days = dayNumber(now) - dayNumber(lastActive);
  if (streak < 1) return 1;
  if (days <= 0) return streak;
  return days === 1 ? streak + 1 : 1;
}

export async function updateStreak(userId: number) {
  await ensureUserProfile(userId);
  const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
  if (!profile) return;

  const now = new Date();
  const last = profile.lastStudyDate;
  if (last && dayNumber(parseDbTime(last)) >= dayNumber(now)) return profile.streak;

  // Profiles from before lastStudyDate was filled in only have updatedAt to go by
  const newStreak = nextStreak(profile.streak, parseDbTime(last ?? profile.updatedAt), now);

  // Pages ask for the profile several times at once; only the first request counts the day
  const counted = await db.update(userProfiles)
    .set({
      streak: newStreak,
      streakLongest: sql`greatest(${userProfiles.streakLongest}, ${newStreak})`,
      lastStudyDate: now.toISOString(),
    })
    .where(and(
      eq(userProfiles.userId, userId),
      last ? eq(userProfiles.lastStudyDate, last) : isNull(userProfiles.lastStudyDate)
    ))
    .returning({ id: userProfiles.id });
  if (counted.length === 0) return newStreak;

  if (newStreak > profile.streak && newStreak > 1) {
    await awardXP(userId, 10, "Daily Streak Maintained!");
    if (newStreak === 7) await awardXP(userId, 100, "7-Day Streak Milestone!");
    if (newStreak === 14) await awardXP(userId, 200, "14-Day Streak Milestone!");
    if (newStreak === 30) await awardXP(userId, 500, "30-Day Streak Milestone!");
  }
  await syncStreakChallenges(userId, newStreak);

  return newStreak;
}

/** Adds to the progress of every open challenge in a category. */
export async function updateChallengeProgress(userId: number, category: string, amount: number) {
  await progressChallenges(userId, category, sql`uc."currentProgress" + ${amount}::int`);
}

/** Streak challenges follow the length of the streak, so progress is set to the best one reached. */
async function syncStreakChallenges(userId: number, streak: number) {
  await progressChallenges(userId, "streak", sql`greatest(uc."currentProgress", ${streak}::int)`);
}

async function progressChallenges(userId: number, category: string, progress: ReturnType<typeof sql>) {
  // Give the user a record for each challenge that has none yet. Locking the user's row first
  // keeps two requests from both adding it.
  await db.batch([
    db.execute(sql`select id from "users" where id = ${userId} for update`),
    db.execute(sql`
      insert into "userChallenges" ("userId", "challengeId")
      select ${userId}::int, c.id from "challenges" c
      where c.category::text = ${category}
        and not exists (select 1 from "userChallenges" uc where uc."userId" = ${userId} and uc."challengeId" = c.id)`),
  ]);

  const now = new Date().toISOString();
  const updated = await db.execute(sql`
    update "userChallenges" uc
    set "currentProgress" = ${progress},
        "completed" = case when ${progress} >= c."targetValue" then 1 else 0 end,
        "completedAt" = case when ${progress} >= c."targetValue" then ${now}::timestamp end,
        "updatedAt" = ${now}::timestamp
    from "challenges" c
    where c.id = uc."challengeId" and uc."userId" = ${userId} and uc."completed" = 0 and c.category::text = ${category}
    returning uc."completed", c.title, c."rewardXp", c."rewardBadgeName"`);

  for (const challenge of updated.rows as { completed: number, title: string, rewardXp: number, rewardBadgeName: string | null }[]) {
    if (challenge.completed !== 1) continue;
    await awardXP(userId, challenge.rewardXp, `Completed Challenge: ${challenge.title}`);
    if (challenge.rewardBadgeName) {
      await db.insert(userBadges).values({
        userId,
        badgeName: challenge.rewardBadgeName,
        badgeIcon: "🏆", // Default icon
        description: `Earned for completing: ${challenge.title}`
      });
    }
  }
}
