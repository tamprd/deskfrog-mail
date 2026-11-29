function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const env = {
  get supabaseUrl() { return req("NEXT_PUBLIC_SUPABASE_URL"); },
  get supabaseAnonKey() { return req("NEXT_PUBLIC_SUPABASE_ANON_KEY"); },
  get serviceRoleKey() { return req("SUPABASE_SERVICE_ROLE_KEY"); },
  get appUrl() { return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""); },
  get cronSecret() { return req("CRON_SECRET"); },
  get awsRegion() { return process.env.AWS_REGION ?? "ap-southeast-2"; },
  get sesConfigurationSet() { return process.env.SES_CONFIGURATION_SET || undefined; },
  get sharedSendingDomain() { return req("SHARED_SENDING_DOMAIN"); },
  // Trimmed: values pasted into dashboards often pick up a stray space or newline.
  // Sandbox application IDs start with "sandbox-", so the app ID decides; SQUARE_ENV only matters if there's no app ID.
  get squareEnv() {
    const appId = (process.env.NEXT_PUBLIC_SQUARE_APPLICATION_ID ?? "").trim();
    if (appId) return appId.startsWith("sandbox-") ? "sandbox" : "production";
    return (process.env.SQUARE_ENV ?? "").trim().toLowerCase() === "production" ? "production" : "sandbox";
  },
  get squareAccessToken() { return req("SQUARE_ACCESS_TOKEN").trim(); },
  get squareApplicationId() { return (process.env.NEXT_PUBLIC_SQUARE_APPLICATION_ID ?? "").trim(); },
  get squareLocationId() { return req("SQUARE_LOCATION_ID").trim(); },
  get squareWebhookKey() { return req("SQUARE_WEBHOOK_SIGNATURE_KEY").trim(); },
  get sesMaxPerSecond() { return Number(process.env.SES_MAX_PER_SECOND ?? 14); },
};
