import { spawn } from "node:child_process";
import net from "node:net";

function isPortOpen(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      resolve(false);
    });
  });
}

async function waitForPort(port, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

const children = [];

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) {
      child.kill();
    }
  }
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

const backendPort = Number(process.env.PORT || 5000);
const alreadyRunning = await isPortOpen(backendPort);

if (!alreadyRunning) {
  const server = spawn(process.execPath, ["backend/index.js"], {
    stdio: "inherit",
  });
  children.push(server);
  server.on("exit", (code) => {
    if (code && code !== 0) {
      console.warn(`Backend exited with code ${code}; frontend will use public API fallback.`);
    }
  });
  await waitForPort(backendPort);
}

const vite = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", ...process.argv.slice(2)],
  { stdio: "inherit" }
);
children.push(vite);

vite.on("exit", (code) => shutdown(code ?? 0));
