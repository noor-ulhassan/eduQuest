// Must be the first import: ES module imports are evaluated before this
// file's body, so env vars have to be loaded before any other module reads them.
import "dotenv/config";
import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";
import cookieParser from "cookie-parser";
import connectDB from "./database/dbConnect.js";
import userRoute from "./routes/user.routes.js";
import aiRoute from "./routes/aiRoutes.js";
import authRoute from "./routes/auth.routes.js";
import documentRoute from "./routes/documentRoutes.js";
import playgroundRoute from "./routes/playgroundRoutes.js";
import curriculumRoute from "./routes/curriculumRoutes.js";
import leaderboardRoute from "./routes/leaderboardRoutes.js";
import competitionRoutes from "./routes/competitionRoutes.js";
import codeRoute from "./routes/codeRoutes.js";
import chapterRoute from "./routes/chapterRoutes.js";
import discussionRoutes from "./routes/discussionRoutes.js";
import { initializeSocket } from "./competition/socketHandler.js";
import quizAttemptRoute from "./routes/quizAttemptRoutes.js";
import questRoute from "./routes/questRoutes.js";
import gamificationRoute from "./routes/gamificationRoutes.js";
import skillRoute from "./routes/skillRoute.js";
import suggestionRoute from "./routes/suggestionRoutes.js";
import errorHandler from "./middleware/errorHandler.js";

// 1. Environment variables are loaded by the "dotenv/config" import above.

// 2. Initialize Express App + HTTP Server + Socket.io
const app = express();
const httpServer = http.createServer(app);
const PORT = process.env.PORT;

// When deployed behind a reverse proxy (Render, Railway, Nginx...), set
// TRUST_PROXY (usually "1") so rate limits see the real client IP.
if (process.env.TRUST_PROXY) {
  const tp = process.env.TRUST_PROXY;
  app.set("trust proxy", /^\d+$/.test(tp) ? Number(tp) : tp === "true" ? true : tp);
}

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Initialize Socket.io handlers
initializeSocket(io);

// 4. Connect to Database
connectDB();
// 5. Apply Middlewares

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

// app.use(cors());

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// 6. Static Folder for Uploads

// 7. API Routes
app.use("/api/v1/user", userRoute);
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/ai", aiRoute);
app.use("/api/v1/documents", documentRoute);
app.use("/api/v1/quiz-attempts", quizAttemptRoute);
app.use("/api/v1/playground", playgroundRoute);
app.use("/api/v1/curriculum", curriculumRoute);
app.use("/api/v1/leaderboard", leaderboardRoute);
app.use("/api/v1/competition", competitionRoutes);
app.use("/api/v1/code", codeRoute);
app.use("/api/v1/chapters", chapterRoute);
app.use("/api/v1/discussions", discussionRoutes);
app.use("/api/v1/quests", questRoute);
app.use("/api/v1/gamification", gamificationRoute);
app.use("/api/v1/skills", skillRoute);
app.use("/api/v1/suggestions", suggestionRoute);

app.use(errorHandler);
httpServer.listen(PORT, () => {
  console.log(`Server listening at port ${PORT}`);
});
