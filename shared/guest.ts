export const GUEST_LOGIN_METHOD = "guest";

/** How long a guest account lasts. */
export const GUEST_DAYS = 30;

/** What a guest can do before the site asks them to sign up. */
export const GUEST_MAX_FILES = 1;
export const GUEST_MAX_AI_MESSAGES = 20;

/** The site recognises these messages and opens the sign-up window. */
export const GUEST_LIMIT_MESSAGES = {
  social: "Sign up for free to chat, post and join groups.",
  upload: "Sign up for free to upload more than one file.",
  ai: "Sign up for free to keep talking to the AI coach.",
} as const;

export type GuestLimit = keyof typeof GUEST_LIMIT_MESSAGES;

export const isGuest = (user?: { loginMethod: string | null } | null) =>
  user?.loginMethod === GUEST_LOGIN_METHOD;
