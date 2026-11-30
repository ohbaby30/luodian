import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.dirname(fileURLToPath(import.meta.url));
const standaloneServer = path.resolve(directory, "..", "server.js");
const migration = spawn(process.execPath, [path.join(directory, "init-db.mjs")], { stdio: "inherit", env: process.env });

migration.on("error", (error) => {
  console.error("Failed to run database initialization:", error);
  process.exit(1);
});

migration.on("exit", (code) => {
  if (code !== 0) process.exit(code || 1);
  const app = fs.existsSync(standaloneServer)
    ? spawn(process.execPath, [standaloneServer], { stdio: "inherit", env: process.env })
    : spawn("npm", ["run", "start"], { stdio: "inherit", env: process.env });
  app.on("error", (error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
  });
  process.on("SIGTERM", () => app.kill("SIGTERM"));
  process.on("SIGINT", () => app.kill("SIGINT"));
  app.on("exit", (appCode) => process.exit(appCode ?? 1));
});
