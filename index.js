import { env, assertEnvironment } from "./src/config/env.js";
import { connectToDatabase } from "./src/config/db.js";
import app from "./src/app.js";

assertEnvironment();

// Render and other persistent Node hosts run the HTTP listener. Vercel imports
// the Express app as a serverless function and manages the listener itself.
if (!process.env.VERCEL) {
  try {
    await connectToDatabase();
    app.listen(env.port, () => {
      console.log(`Assignment 8 API listening on port ${env.port}`);
    });
  } catch (error) {
    console.error("Server startup failed: MongoDB connection could not be established.");
    if (!env.isProduction) console.error(error);
    process.exit(1);
  }
}

export default app;
