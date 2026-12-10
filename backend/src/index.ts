import app from "./app.ts";
import { env } from "./env.ts";
import { pool } from "./db/index.ts";

const server = app.listen(env.PORT, () => {
  console.log(`App running on ${env.PORT}`);
});

// Docker waits 10 seconds before forcing a stop, so finish a little sooner
const SHUTDOWN_TIMEOUT_MS = 8_000;
let isShuttingDown = false;

function shutdown(signal: NodeJS.Signals) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received, shutting down`);

  // If requests take too long, give up and exit anyway
  setTimeout(() => {
    console.error("Shutdown took too long, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  // Stop accepting new connections, and let requests in progress finish
  server.close(async (serverError) => {
    try {
      await pool.end();
    } catch (poolError) {
      console.error("Could not close the database pool:", poolError);
      process.exit(1);
    }
    process.exit(serverError ? 1 : 0);
  });

  // Close keep-alive connections that aren't handling a request right now
  server.closeIdleConnections();
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
