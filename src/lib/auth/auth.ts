import crypto from "node:crypto";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { query } from "@/lib/database/pool";
import { TrustVaultPgAdapter } from "./pg-adapter";
import { verifyPassword } from "./password";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { recordAuditEvent } from "@/lib/security/audit";
import { findUserByEmail } from "@/repositories/user.repository";
import { loginSchema } from "@/lib/validation/schemas";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const googleConfigured = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
);

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  adapter: TrustVaultPgAdapter(),
  session: {
    strategy: "jwt",
    maxAge: SESSION_TTL_SECONDS,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  cookies: {
    sessionToken: {
      name:
        process.env.NODE_ENV === "production"
          ? "__Secure-trustvault.session-token"
          : "trustvault.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  providers: [
    ...(googleConfigured
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID!,
            clientSecret: process.env.AUTH_GOOGLE_SECRET!,
            authorization: {
              params: {
                prompt: "select_account",
              },
            },
          }),
        ]
      : []),
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse({
          email: credentials?.email,
          password: credentials?.password,
        });
        if (!parsed.success) {
          return null;
        }

        const { email, password } = parsed.data;
        const maxAttempts = Number(process.env.RATE_LIMIT_LOGIN_MAX ?? 10);
        const windowSeconds = Number(
          process.env.RATE_LIMIT_LOGIN_WINDOW_SECONDS ?? 900
        );

        await checkRateLimit({
          key: `login:${email}`,
          maxAttempts,
          windowSeconds,
        });

        const user = await findUserByEmail(email);
        if (!user || !user.password_hash) {
          await recordAuditEvent({
            actorId: user?.id ?? null,
            action: "LOGIN_FAILED",
            outcome: "DENIED",
            metadata: { method: "credentials", reason: "invalid_credentials" },
            requestId: crypto.randomUUID(),
          });
          return null;
        }

        const valid = await verifyPassword(user.password_hash, password);
        if (!valid) {
          await recordAuditEvent({
            actorId: user.id,
            action: "LOGIN_FAILED",
            outcome: "DENIED",
            metadata: { method: "credentials", reason: "invalid_password" },
            requestId: crypto.randomUUID(),
          });
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.avatar_url,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "google") {
        // Require verified Google email
        const emailVerified = Boolean(
          (profile as { email_verified?: boolean } | undefined)?.email_verified
        );
        if (!emailVerified || !user.email) {
          await recordAuditEvent({
            actorId: null,
            action: "LOGIN_FAILED",
            outcome: "DENIED",
            metadata: { method: "google", reason: "unverified_google_email" },
            requestId: crypto.randomUUID(),
          });
          return false;
        }

        // Prevent OAuth account takeover via unsafe email-based linking:
        // If an account with this email already exists with a password_hash and
        // no verified email or no existing google account link, block silent takeover.
        const existing = await findUserByEmail(user.email);
        if (existing) {
          const linkedGoogle = await query<{ id: string }>(
            `SELECT id FROM accounts WHERE user_id = $1 AND provider = 'google' LIMIT 1`,
            [existing.id]
          );
          if (linkedGoogle.rows.length === 0 && existing.password_hash && !existing.email_verified) {
            await recordAuditEvent({
              actorId: existing.id,
              action: "LOGIN_FAILED",
              outcome: "DENIED",
              metadata: { method: "google", reason: "oauth_account_not_linked" },
              requestId: crypto.randomUUID(),
            });
            return "/login?error=OAuthAccountNotLinked";
          }
        }
      }
      return true;
    },

    async jwt({ token, user, account }) {
      // On initial sign-in, mint a server-side session row in PostgreSQL and audit LOGIN once
      if (user?.id) {
        const sessionToken = crypto.randomBytes(32).toString("hex");
        const expires = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

        await query(
          `INSERT INTO sessions (session_token, user_id, expires)
           VALUES ($1, $2, $3)`,
          [sessionToken, user.id, expires]
        );

        await recordAuditEvent({
          actorId: user.id,
          action: "LOGIN",
          outcome: "SUCCESS",
          metadata: { method: account?.provider ?? "credentials" },
          requestId: crypto.randomUUID(),
          idempotencyKey: `login:${sessionToken}`,
        });

        token.sessionToken = sessionToken;
        token.userId = user.id;
      }
      return token;
    },

    async session({ session, token }) {
      if (typeof token.sessionToken === "string") {
        (session as unknown as { sessionToken?: string }).sessionToken =
          token.sessionToken;
      }
      return session;
    },
  },
  events: {
    async signOut(message) {
      if ("token" in message && message.token?.sessionToken) {
        const sessionToken = String(message.token.sessionToken);
        const res = await query<{ user_id: string }>(
          `DELETE FROM sessions WHERE session_token = $1 RETURNING user_id`,
          [sessionToken]
        );
        const userId = res.rows[0]?.user_id ?? null;
        if (userId) {
          await recordAuditEvent({
            actorId: userId,
            action: "LOGOUT",
            outcome: "SUCCESS",
            metadata: {},
            requestId: crypto.randomUUID(),
          }).catch(() => {});
        }
      }
    },
  },
});
