import { loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

module.exports = defineConfig({
  plugins: process.env.DISABLE_MEDUSA_CLOUD_PLUGIN === "true"
    ? [{ resolve: "@medusajs/cloud", options: { disabled: true } }]
    : [],
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    }
  },
  modules: [
    {
      resolve: "./src/modules/ica-catalog",
    },
    {
      resolve: "./src/modules/ica-manufacturing",
    },
  ],
})
