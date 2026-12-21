import { EnvError, getEnv } from "./env";

// Stops the server with a clear message if a required variable is missing.
try {
  getEnv();
} catch (error) {
  if (error instanceof EnvError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
