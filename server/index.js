// Importing necessary modules and packages
const express = require("express");
const app = express();
const userRoutes = require("./routes/user");
const profileRoutes = require("./routes/profile");
const courseRoutes = require("./routes/Course");
const paymentRoutes = require("./routes/Payments");
const contactUsRoute = require("./routes/Contact");
const certificateRoutes = require("./routes/Certificate");
const adminRoutes = require("./routes/Admin");
const database = require("./config/database");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const { cloudinaryConnect } = require("./config/cloudinary");
const fileUpload = require("express-fileupload");
const dotenv = require("dotenv");

// Loading environment variables from .env file
dotenv.config();

const PORT = process.env.PORT || 4000;

// Middlewares
app.use(express.json());
app.use(cookieParser());
// Allowed browser origins: the deployed frontend, any extra comma-separated
// origins in CORS_ORIGINS, and localhost on any port when NODE_ENV=development.
const allowedOrigins = [
  "https://scholr-9yus.vercel.app",
  ...(process.env.CORS_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
];
const LOCALHOST_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(
  cors({
    origin: (origin, callback) => {
      const allowed =
        !origin || // same-origin requests and non-browser clients (curl, server-to-server)
        allowedOrigins.includes(origin) ||
        (process.env.NODE_ENV === "development" && LOCALHOST_ORIGIN.test(origin));
      callback(null, allowed);
    },
    credentials: true,
  })
);
app.use(
  fileUpload({
    useTempFiles: true,
    tempFileDir: "/tmp/",
  })
);

// Routes
app.use("/api/v1/auth", userRoutes);
app.use("/api/v1/profile", profileRoutes);
app.use("/api/v1/course", courseRoutes);
app.use("/api/v1/payment", paymentRoutes);
app.use("/api/v1/reach", contactUsRoute);
app.use("/api/v1/certificate", certificateRoutes);
app.use("/api/v1/admin", adminRoutes);

app.get("/", (req, res) => {
  return res.json({
    success: true,
    message: "Your server is up and running ...",
  });
});

// ✅ KEY CHANGE — only connect DB and start server if NOT in test mode
if (process.env.NODE_ENV !== "test") {
  database.connect();
  cloudinaryConnect();
  // Resume transcript jobs interrupted by a restart
  require("mongoose").connection.once("open", () => {
    require("./utils/rag/ingest")
      .requeueStuck()
      .catch((e) => console.error("requeueStuck:", e.message))
  });
  app.listen(PORT, () => {
    console.log(`App is listening at ${PORT}`);
  });
}

// ✅ Export app for tests
module.exports = app;