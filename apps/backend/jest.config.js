const { loadEnv } = require("@medusajs/utils")

loadEnv("test", process.cwd())
if (!process.env.DATABASE_URL && !process.env.DB_PASSWORD) {
  loadEnv("development", process.cwd())
}

if (process.env.DATABASE_URL && !process.env.DB_PASSWORD) {
  try {
    const parsed = new URL(process.env.DATABASE_URL)
    process.env.DB_HOST = process.env.DB_HOST || parsed.hostname
    process.env.DB_PORT = process.env.DB_PORT || parsed.port || "5432"
    process.env.DB_USERNAME =
      process.env.DB_USERNAME || decodeURIComponent(parsed.username)
    process.env.DB_PASSWORD = decodeURIComponent(parsed.password)
  } catch {
    // Ignore malformed DATABASE_URL and let @medusajs/test-utils use defaults
  }
}

module.exports = {
  preset: "@medusajs/test-utils",
  transform: {
    "^.+\\.[jt]s$": [
      "@swc/jest",
      {
        jsc: {
          parser: { syntax: "typescript", decorators: true },
        },
      },
    ],
  },
  testEnvironment: "node",
  moduleFileExtensions: ["js", "ts", "json"],
  modulePathIgnorePatterns: ["dist/", "<rootDir>/.medusa/"],
  setupFiles: ["./integration-tests/setup.js"],
}

if (process.env.TEST_TYPE === "integration:http") {
  module.exports.testMatch = ["**/integration-tests/http/*.spec.[jt]s"]
} else if (process.env.TEST_TYPE === "integration:modules") {
  module.exports.testMatch = ["**/src/modules/*/__tests__/**/*.[jt]s"]
} else if (process.env.TEST_TYPE === "unit") {
  module.exports.testMatch = ["**/src/**/__tests__/**/*.unit.spec.[jt]s"]
}
