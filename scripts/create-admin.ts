// Creates an admin account from the command line (used for the very first admin).
//   npm run create-admin -- "Full Name" admin@example.com
// The password is read from the ADMIN_PASSWORD environment variable, or prompted for.
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { createAdminUser } from "../src/server/admins";

async function main() {
  const [name, email] = process.argv.slice(2);
  if (!name || !email) {
    console.error('Usage: npm run create-admin -- "Full Name" email@example.com');
    process.exit(1);
  }
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question("Password (min 10 characters): ");
    rl.close();
  }
  if (password.length < 10) throw new Error("Password must be at least 10 characters.");
  const user = await createAdminUser({ name, email, password }, null);
  console.log(`Created admin ${user.email}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
