/**
 * Stands in for Neon's sign-in service on your own machine. It runs the same
 * open-source library with the same settings, so nobody needs a Neon account to
 * work on this, and tests never create users in the real one. Never deploy it.
 */
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { toNodeHandler } from "better-auth/node";
import { emailOTP, jwt } from "better-auth/plugins";
import { createServer } from "node:http";
import { createTransport } from "nodemailer";
import pg from "pg";

const { AUTH_URL, AUTH_SECRET, AUTH_DATABASE_URL, SITE_URL, SMTP_HOST, SMTP_PORT, PORT = "9999" } = process.env;
const { origin, pathname } = new URL(AUTH_URL);
const mail = createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT), secure: false });
const SUBJECT = { "email-verification": "Verify your email", "forget-password": "Reset your password" };

const options = {
  appName: "CashFlow OS",
  baseURL: origin,
  basePath: pathname,
  secret: AUTH_SECRET,
  trustedOrigins: [SITE_URL, "http://localhost:*"],
  database: new pg.Pool({ connectionString: AUTH_DATABASE_URL, options: "-c search_path=neon_auth" }),
  advanced: { cookiePrefix: "neon-auth", useSecureCookies: true, database: { generateId: "uuid" } },
  rateLimit: { enabled: false },
  telemetry: { enabled: false },
  emailAndPassword: { enabled: true, requireEmailVerification: true, revokeSessionsOnPasswordReset: true },
  emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: true },
  user: { additionalFields: { role: { type: "string", required: false, input: false }, banned: { type: "boolean", required: false, defaultValue: false, input: false } } },
  plugins: [
    emailOTP({
      overrideDefaultEmailVerification: true,
      sendVerificationOTP: async ({ email, otp, type }) => {
        await mail.sendMail({ from: "CashFlow OS <auth@cashflow.local>", to: email, subject: SUBJECT[type] ?? "Your code", text: `Your code is ${otp}. It works for 5 minutes.` });
      },
    }),
    jwt({
      jwks: { jwksPath: "/.well-known/jwks.json" },
      jwt: { issuer: origin, audience: origin, expirationTime: "15m", definePayload: ({ user: { image: _, ...user } }) => ({ ...user, banned: Boolean(user.banned), role: "authenticated" }) },
    }),
  ],
};

await (await getMigrations(options)).runMigrations();
const handle = toNodeHandler(betterAuth(options));
createServer((req, res) => (req.url === "/up" ? res.end("ok") : handle(req, res))).listen(Number(PORT), () => console.log(`Local sign-in service on ${AUTH_URL}`));
