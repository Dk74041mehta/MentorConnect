
import sessionRoutes from "./routes/sessionRoutes.js";
import jwt from "jsonwebtoken";
import mentorshipRoutes from "./routes/mentorshipRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import codeRoutes from "./routes/codeRoutes.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import prisma from "./db.js";
import authMiddleware from "./middleware/authMiddleware.js";
import { createServer } from "http";
import { Server } from "socket.io";
import registerVideoSignaling from "./videoSignaling.js";

dotenv.config();

const app = express();
const httpServer = createServer(app);

// Allowed frontend origins
const allowedOrigins = [
  "http://localhost:5173",
  ...(process.env.CLIENT_URL || "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean),
];

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
};

const io = new Server(httpServer, {
  cors: corsOptions,
});

const DEFAULT_CODE =
  'function greet() {\n  console.log("Hello MentorConnect!");\n}\n\ngreet();';

const supportedLanguages = [
  "javascript",
  "python",
  "java",
  "cpp",
  "c",
];

app.use(cors(corsOptions));
app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/mentorship", mentorshipRoutes);
app.use("/api/code", codeRoutes);
app.use("/api/sessions", sessionRoutes);

// Home Route
app.get("/", (req, res) => {
  res.send("MentorConnect Backend is Running!");
});

// Test Route
app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "Frontend and Backend Connected Successfully!",
  });
});

// Database Test
app.get("/api/db-test", async (req, res) => {
  try {
    const userCount = await prisma.user.count();

    res.json({
      success: true,
      message: "Database connected successfully!",
      userCount,
    });
  } catch (error) {
    console.error("Database Error:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

// Protected Profile Route
app.get("/api/auth/profile", authMiddleware, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: req.user.userId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      message: "Profile fetched successfully!",
      user,
    });
  } catch (error) {
    console.error("Profile Error:", error);

    res.status(500).json({
      success: false,
      message: "Could not fetch profile",
    });
  }
});

// Get All Registered Mentors
app.get("/api/mentors", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "STUDENT") {
      return res.status(403).json({
        success: false,
        message: "Only students can view mentors",
      });
    }

    const mentors = await prisma.user.findMany({
      where: {
        role: "MENTOR",
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.status(200).json({
      success: true,
      count: mentors.length,
      mentors,
    });
  } catch (error) {
    console.error("Mentor Fetch Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch mentors",
    });
  }
});

// Socket.IO Authentication
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication required"));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    socket.data.user = decoded;

    next();
  } catch (error) {
    next(new Error("Invalid or expired token"));
  }
});

// Register WebRTC Video Signaling
registerVideoSignaling(io, prisma);

// Socket.IO Connection
io.on("connection", (socket) => {
  const user = socket.data.user;

  console.log("Authenticated user connected:", user.userId);

  // ---------------- CHAT ----------------

  // Join authorized mentorship chat room
  socket.on("join-chat", async ({ requestId } = {}) => {
    try {
      if (!requestId) {
        return socket.emit("chat-error", {
          message: "Request ID is required",
        });
      }

      const request = await prisma.mentorshipRequest.findFirst({
        where: {
          id: requestId,
          status: "ACCEPTED",
          OR: [
            { studentId: user.userId },
            { mentorId: user.userId },
          ],
        },
      });

      if (!request) {
        return socket.emit("chat-error", {
          message: "You are not authorized to join this chat",
        });
      }

      const room = `mentorship:${request.id}`;

      await socket.join(room);

      const previousMessages = await prisma.message.findMany({
        where: {
          mentorshipRequestId: request.id,
        },
        include: {
          sender: {
            select: {
              role: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 100,
      });

      const chatHistory = previousMessages.reverse().map((msg) => ({
        id: msg.id,
        requestId: request.id,
        senderId: msg.senderId,
        senderRole: msg.sender.role,
        text: msg.text,
        sentAt: msg.createdAt.toISOString(),
      }));

      socket.emit("chat-history", {
        requestId: request.id,
        messages: chatHistory,
      });

      socket.emit("chat-joined", {
        requestId: request.id,
        message: "Joined chat successfully",
      });
    } catch (error) {
      console.error("Join Chat Error:", error);

      socket.emit("chat-error", {
        message: "Unable to join chat",
      });
    }
  });

  // Save and send chat message
  socket.on("send-message", async ({ requestId, text } = {}) => {
    try {
      if (
        !requestId ||
        typeof text !== "string" ||
        !text.trim() ||
        text.trim().length > 2000
      ) {
        return socket.emit("chat-error", {
          message: "Invalid message",
        });
      }

      const room = `mentorship:${requestId}`;

      if (!socket.rooms.has(room)) {
        return socket.emit("chat-error", {
          message: "Join the chat before sending messages",
        });
      }

      const request = await prisma.mentorshipRequest.findFirst({
        where: {
          id: requestId,
          status: "ACCEPTED",
          OR: [
            { studentId: user.userId },
            { mentorId: user.userId },
          ],
        },
      });

      if (!request) {
        return socket.emit("chat-error", {
          message: "Chat access denied",
        });
      }

      const savedMessage = await prisma.message.create({
        data: {
          mentorshipRequestId: request.id,
          senderId: user.userId,
          text: text.trim(),
        },
        include: {
          sender: {
            select: {
              role: true,
            },
          },
        },
      });

      const messageData = {
        id: savedMessage.id,
        requestId: request.id,
        senderId: savedMessage.senderId,
        senderRole: savedMessage.sender.role,
        text: savedMessage.text,
        sentAt: savedMessage.createdAt.toISOString(),
      };

      io.to(room).emit("receive-message", messageData);
    } catch (error) {
      console.error("Send Message Error:", error);

      socket.emit("chat-error", {
        message: "Unable to save or send message",
      });
    }
  });

  // ---------------- COLLABORATIVE CODE EDITOR ----------------

  // Join editor and load saved document
  socket.on("code:join", async ({ requestId } = {}) => {
    try {
      if (!requestId) {
        return socket.emit("code:error", {
          message: "Request ID is required",
        });
      }

      const request = await prisma.mentorshipRequest.findFirst({
        where: {
          id: requestId,
          status: "ACCEPTED",
          OR: [
            { studentId: user.userId },
            { mentorId: user.userId },
          ],
        },
      });

      if (!request) {
        return socket.emit("code:error", {
          message: "You are not authorized to access this editor",
        });
      }

      const document = await prisma.codeDocument.upsert({
        where: {
          mentorshipRequestId: request.id,
        },
        update: {},
        create: {
          mentorshipRequestId: request.id,
          code: DEFAULT_CODE,
          language: "javascript",
        },
      });

      const room = `code:${request.id}`;

      await socket.join(room);

      socket.emit("code:joined", {
        requestId: request.id,
        code: document.code,
        language: document.language,
      });

      console.log("User joined collaborative editor:", user.userId);
    } catch (error) {
      console.error("Code Join Error:", error);

      socket.emit("code:error", {
        message: "Unable to load saved code",
      });
    }
  });

  // Save code and broadcast changes
  socket.on("code:change", async (data = {}) => {
    try {
      const { requestId, code, language } = data;

      if (
        !requestId ||
        typeof code !== "string" ||
        code.length > 20000
      ) {
        return socket.emit("code:error", {
          message: "Invalid code update",
        });
      }

      const room = `code:${requestId}`;

      if (!socket.rooms.has(room)) {
        return socket.emit("code:error", {
          message: "Join the editor before changing code",
        });
      }

      const request = await prisma.mentorshipRequest.findFirst({
        where: {
          id: requestId,
          status: "ACCEPTED",
          OR: [
            { studentId: user.userId },
            { mentorId: user.userId },
          ],
        },
      });

      if (!request) {
        return socket.emit("code:error", {
          message: "Editor access denied",
        });
      }

      if (
        language !== undefined &&
        !supportedLanguages.includes(language)
      ) {
        return socket.emit("code:error", {
          message: "Unsupported programming language",
        });
      }

      const document = await prisma.codeDocument.upsert({
        where: {
          mentorshipRequestId: request.id,
        },
        update: {
          code,
          ...(language !== undefined ? { language } : {}),
        },
        create: {
          mentorshipRequestId: request.id,
          code,
          language: language || "javascript",
        },
      });

      socket.to(room).emit("code:updated", {
        requestId: request.id,
        code: document.code,
        language: document.language,
      });

      socket.emit("code:saved", {
        requestId: request.id,
        message: "Code saved successfully",
      });
    } catch (error) {
      console.error("Code Save Error:", error);

      socket.emit("code:error", {
        message: "Unable to save or synchronize code",
      });
    }
  });

  // Leave collaborative editor
  socket.on("code:leave", ({ requestId } = {}) => {
    if (!requestId) return;

    const room = `code:${requestId}`;

    if (socket.rooms.has(room)) {
      socket.leave(room);
      console.log("User left collaborative editor:", user.userId);
    }
  });

  // ---------------- DISCONNECT ----------------

  socket.on("disconnect", () => {
    console.log("User disconnected:", user.userId);
  });
});

// ---------------- START SERVER ----------------

const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log("Socket.IO server is ready!");
  console.log("WebRTC signaling is ready!");
  console.log("Code execution API is ready!");
  console.log("Collaborative code editor is ready!");
});
