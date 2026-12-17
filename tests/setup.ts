import { config } from "dotenv";

// Integration tests run against the separate test database in .env.test, never the dev one.
config({ path: ".env.test", override: true, quiet: true });
if (process.env.TEST_DATABASE !== "1") throw new Error("Refusing to run: .env.test did not load.");
