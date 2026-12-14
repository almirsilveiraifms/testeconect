
import 'dotenv/config';
import gracefulShutdown from "http-graceful-shutdown";
import https from 'https';
import fs from 'fs';
import path from 'path';
import app from "./app";
import cron from "node-cron";
import { initIO } from "./libs/socket";
import logger from "./utils/logger";
import { StartAllWhatsAppsSessions } from "./services/WbotServices/StartAllWhatsAppsSessions";
import Company from "./models/Company";
import BullQueue from './libs/queue';
import { startQueueProcess } from "./queues";
import sequelize from "./database";

const classifyDbError = (err: any): string => {
  const code = err?.parent?.code || err?.original?.code || err?.code || "";
  const msg = String(err?.message || "");

  if (code === "28P01" || code === "28000" || /password|authentication/i.test(msg)) {
    return "AUTH_FAILURE";
  }
  if (code === "ENOTFOUND" || code === "EAI_AGAIN" || /ENOTFOUND|getaddrinfo/i.test(msg)) {
    return "DNS_FAILURE";
  }
  if (code === "ETIMEDOUT" || /timeout|timed out/i.test(msg)) {
    return "CONNECTION_TIMEOUT";
  }
  if (/ssl|tls|certificate|self-signed|pg_hba\.conf/i.test(msg)) {
    return "SSL_ERROR";
  }
  if (code === "53300" || /too many clients|remaining connection slots/i.test(msg)) {
    return "CONNECTION_LIMIT";
  }
  if (code === "42P01" || /relation .* does not exist/i.test(msg)) {
    return "MISSING_TABLE";
  }

  return "UNKNOWN_DB_ERROR";
};

const bootstrapServer = async (protocolLabel: string) => {
  const effectiveDbUser =
    sequelize.config.username ||
    process.env.PGUSER ||
    process.env.USER ||
    "(unset)";

  logger.info(`[DB] Effective PostgreSQL user: ${effectiveDbUser}`);

  try {
    await sequelize.authenticate();
    logger.info("[DB] PostgreSQL connection established successfully.");
  } catch (err: any) {
    const category = classifyDbError(err);
    const rawCode = err?.parent?.code || err?.original?.code || err?.code || "";
    const code = /^[A-Z0-9]{5}$/.test(rawCode) ? rawCode : "N/A";

    logger.error(
      `[DB] Startup connection failed (${category}, code=${code}).`
    );

    process.exit(1);
  }

  try {
    const companies = await Company.findAll({
      where: { status: true },
      attributes: ["id"]
    });

    const allPromises: any[] = [];

    companies.map(async c => {
      const promise = StartAllWhatsAppsSessions(c.id);
      allPromises.push(promise);
    });

    Promise.all(allPromises).then(async () => {
      await startQueueProcess();
    });

    if (process.env.REDIS_URI_ACK && process.env.REDIS_URI_ACK !== '') {
      BullQueue.process();
    }

    logger.info(`Server started on port: ${process.env.PORT}${protocolLabel}`);
  } catch (err: any) {
    const category = classifyDbError(err);
    const rawCode = err?.parent?.code || err?.original?.code || err?.code || "";
    const code = /^[A-Z0-9]{5}$/.test(rawCode) ? rawCode : "N/A";

    logger.error(
      `[DB] Startup query failed (${category}, code=${code}).`
    );

    process.exit(1);
  }
};

const registerProcessHandlers = () => {
  process.on("uncaughtException", err => {
    console.error(`${new Date().toUTCString()} uncaughtException:`, err.message);
    console.error(err.stack);
    process.exit(1);
  });

  process.on("unhandledRejection", (reason, p) => {
    console.error(
      `${new Date().toUTCString()} unhandledRejection:`,
      reason,
      p
    );
    process.exit(1);
  });
};

registerProcessHandlers();

if (process.env.CERTIFICADOS == "true") {
  const httpsOptions = {
    key: fs.readFileSync(process.env.SSL_KEY_FILE),
    cert: fs.readFileSync(process.env.SSL_CRT_FILE)
  };

  const server = https.createServer(httpsOptions, app).listen(process.env.PORT, () => {
    bootstrapServer(" with HTTPS");
  });

  initIO(server);
  gracefulShutdown(server);
} else {
  const server = app.listen(process.env.PORT, () => {
    bootstrapServer("");
  });

  initIO(server);
  gracefulShutdown(server);
}
