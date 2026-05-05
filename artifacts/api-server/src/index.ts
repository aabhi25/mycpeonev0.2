import app from "./app";
import { logger } from "./lib/logger";
import { seedIfEmpty } from "./lib/seed";
import { warmLocalEmbedder } from "./lib/localEmbedder";
import { startEmbeddingRetryWorker } from "./lib/embeddingRetry";
import { recoverBackfillState } from "./lib/backfillProgress";
import { migratePlatformR2ConfigFromLegacy } from "./lib/migratePlatformR2Config";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function start() {
  try {
    await seedIfEmpty();
  } catch (err) {
    logger.error({ err }, "Failed to seed database");
  }
  // Idempotent: copies a legacy business_r2_configs row into the new
  // platform_r2_configs singleton if the latter is empty. Safe no-op when
  // the legacy table no longer exists or platform_r2_configs is populated.
  try {
    await migratePlatformR2ConfigFromLegacy();
  } catch (err) {
    logger.warn({ err }, "Failed to run platform R2 legacy migration");
  }
  // Reconcile any backfill job that was running when the process died,
  // and start the embedding retry worker so failed uploads get re-tried.
  try {
    await recoverBackfillState();
  } catch (err) {
    logger.warn({ err }, "Failed to recover backfill state");
  }
  startEmbeddingRetryWorker();
  // Warm the local transformer model in the background so it's ready
  // by the time the first request that needs it arrives. Not awaited.
  void warmLocalEmbedder();
  app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }
    logger.info({ port }, "Server listening");
  });
}

start();
