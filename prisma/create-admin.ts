import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";
import * as readline from "readline";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function ask(rl: readline.Interface, question: string): Promise<string> {
  return new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));
}

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    console.log("=== Create SITnSavour ADMIN Account ===");
    const firstName = await ask(rl, "First name: ");
    const lastName = await ask(rl, "Last name: ");
    const email = (await ask(rl, "Email: ")).toLowerCase();
    const password = await ask(rl, "Password (min 8 chars): ");
    const confirm = await ask(rl, "Confirm password: ");

    if (!firstName || !lastName || !email.includes("@")) {
      console.error("Valid first name, last name, and email are required.");
      process.exit(1);
    }
    if (password.length < 8) {
      console.error("Password must be at least 8 characters.");
      process.exit(1);
    }
    if (password !== confirm) {
      console.error("Passwords do not match.");
      process.exit(1);
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.error(`A user with email "${email}" already exists (role: ${existing.role}).`);
      process.exit(1);
    }

    const admin = await prisma.user.create({
      data: {
        firstName,
        lastName,
        email,
        passwordHash: hashPassword(password),
        role: "ADMIN",
        isActive: true,
        mustChangePassword: false,
      },
      select: { id: true, email: true, role: true },
    });

    console.log(`\nCreated ADMIN account: ${admin.email} (id: ${admin.id})`);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
