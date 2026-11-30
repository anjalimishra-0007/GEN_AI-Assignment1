import { spawn } from "node:child_process";
import path from "node:path";

const rootDir = process.cwd();
const backendDir = path.join(rootDir, "backend");
const frontendDir = path.join(rootDir, "frontend");
const uvicornBin = path.join(backendDir, ".venv", "bin", "uvicorn");

const backend = spawn(
  uvicornBin,
  ["app.main:app", "--reload", "--port", "8010"],
  { cwd: backendDir, stdio: "inherit" }
);

const frontend = spawn("npm", ["run", "dev"], {
  cwd: frontendDir,
  stdio: "inherit",
});

function shutdown(signal) {
  backend.kill(signal);
  frontend.kill(signal);
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

backend.on("exit", (code) => {
  if (code && code !== 0) {
    console.error(`Backend exited with code ${code}`);
    frontend.kill("SIGTERM");
    process.exit(code);
  }
});

frontend.on("exit", (code) => {
  if (code && code !== 0) {
    console.error(`Frontend exited with code ${code}`);
    backend.kill("SIGTERM");
    process.exit(code);
  }
});
