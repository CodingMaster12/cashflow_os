/** Without a sign-in service configured, the site runs as the landing page and the demo only. */
export const accountsOn = () => Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET && process.env.API_URL);
