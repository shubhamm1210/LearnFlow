require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");

// Public imports don't need MongoDB. Keep them available during an Atlas outage.
async function connect() {
  try {
    await connectDB();
  } catch {
    console.warn("Account storage unavailable. Retrying in one minute.");
    setTimeout(connect, 60000).unref();
  }
}

app.listen(process.env.PORT || 10000, "0.0.0.0", connect);
