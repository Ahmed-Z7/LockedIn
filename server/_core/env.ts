export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  forgeApiUrl: process.env.VITE_FORGE_API_URL ?? "",
  forgeApiKey: process.env.VITE_FORGE_API_KEY ?? "",
  groqApiKey: process.env.GROQ_API_KEY ?? "",
  // Comma-separated lists that replace the built-in ones when a model is retired
  geminiModels: process.env.GEMINI_MODELS ?? "",
  groqModels: process.env.GROQ_MODELS ?? "",
};
