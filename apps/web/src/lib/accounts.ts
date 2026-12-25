/** Without a sign-in service configured, the site runs as the landing page and the demo only. */
export const accountsOn = () => Boolean(process.env.SUPABASE_URL && process.env.API_URL);
