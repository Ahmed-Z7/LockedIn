import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import { z } from "zod";
import superjson from "superjson";
import { GUEST_LIMIT_MESSAGES, isGuest } from "@shared/guest";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter: ({ shape, error }) => {
    let message = shape.message;
    if (error.cause instanceof z.ZodError) {
      const fieldErrors = error.cause.flatten().fieldErrors as Record<string, string[] | undefined>;
      const firstError = Object.values(fieldErrors)[0]?.[0];
      message = firstError || error.cause.issues[0]?.message || shape.message;
    }
    return {
      ...shape,
      message,
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

/** For signed-up users only: a guest is asked to sign up. */
export const memberProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (isGuest(ctx.user)) {
    throw new TRPCError({ code: "FORBIDDEN", message: GUEST_LIMIT_MESSAGES.social });
  }
  return next();
});

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
