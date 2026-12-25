/** Session cookies: page scripts can never read them. */
export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: (process.env.SITE_URL ?? "").startsWith("https:"),
};
