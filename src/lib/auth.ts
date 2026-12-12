import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import { schema, userSettings } from "@/db/schema";

export async function getAuth() {
  const { env } = await getCloudflareContext({ async: true });
  const db = drizzle(env.DB, { schema });

  const envVars = env as unknown as Record<string, string | undefined>;
  const secret =
    envVars.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET;
  const baseURL =
    envVars.BETTER_AUTH_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000";
  const googleClientId =
    envVars.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || "";
  const googleClientSecret =
    envVars.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || "";

  return betterAuth({
    secret,
    baseURL,
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
    },
    socialProviders: {
      google: {
        clientId: googleClientId,
        clientSecret: googleClientSecret,
      },
    },
    session: {
      expiresIn: 2592000, // 30 days
      updateAge: 86400, // 1 day
      storeSessionInDatabase: true,
      cookieCache: {
        enabled: true,
        maxAge: 300,
      },
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (newUser) => {
            const now = Date.now();
            await db
              .insert(userSettings)
              .values({
                userId: newUser.id,
                planTier: "free",
                subscriptionStatus: "inactive",
                themeMode: "auto",
                nightStartHour: 19,
                globalSilentPaper: 0,
                timezone: "UTC",
                createdAt: now,
                updatedAt: now,
              })
              .onConflictDoNothing();
          },
        },
      },
    },
  });
}
