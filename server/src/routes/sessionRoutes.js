
import express from "express";
import prisma from "../db.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// ---------------- START SESSION ----------------

router.post("/start", authMiddleware, async (req, res) => {
  try {
    const { requestId } = req.body;

    if (!requestId) {
      return res.status(400).json({
        success: false,
        message: "Request ID is required",
      });
    }

    if (req.user.role !== "MENTOR") {
      return res.status(403).json({
        success: false,
        message: "Only mentors can start a session",
      });
    }

    const request = await prisma.mentorshipRequest.findFirst({
      where: {
        id: requestId,
        mentorId: req.user.userId,
        status: "ACCEPTED",
      },
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Accepted mentorship request not found",
      });
    }

    const activeSession = await prisma.mentorshipSession.findFirst({
      where: {
        mentorshipRequestId: requestId,
        status: "ACTIVE",
      },
    });

    if (activeSession) {
      return res.status(409).json({
        success: false,
        message: "A session is already active",
        session: activeSession,
      });
    }

    const session = await prisma.mentorshipSession.create({
      data: {
        mentorshipRequestId: requestId,
        status: "ACTIVE",
        startedAt: new Date(),
      },
    });

    return res.status(201).json({
      success: true,
      message: "Mentorship session started successfully",
      session,
    });
  } catch (error) {
    console.error("Start Session Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to start session",
    });
  }
});

// ---------------- END SESSION ----------------

router.post("/end", authMiddleware, async (req, res) => {
  try {
    const { requestId } = req.body;

    if (!requestId) {
      return res.status(400).json({
        success: false,
        message: "Request ID is required",
      });
    }

    if (req.user.role !== "MENTOR") {
      return res.status(403).json({
        success: false,
        message: "Only mentors can end a session",
      });
    }

    const request = await prisma.mentorshipRequest.findFirst({
      where: {
        id: requestId,
        mentorId: req.user.userId,
        status: "ACCEPTED",
      },
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Accepted mentorship request not found",
      });
    }

    const activeSession = await prisma.mentorshipSession.findFirst({
      where: {
        mentorshipRequestId: requestId,
        status: "ACTIVE",
      },
    });

    if (!activeSession) {
      return res.status(404).json({
        success: false,
        message: "No active session found",
      });
    }

    const session = await prisma.mentorshipSession.update({
      where: {
        id: activeSession.id,
      },
      data: {
        status: "COMPLETED",
        endedAt: new Date(),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Mentorship session ended successfully",
      session,
    });
  } catch (error) {
    console.error("End Session Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to end session",
    });
  }
});

// ---------------- GET SESSION STATUS ----------------

router.get("/:requestId", authMiddleware, async (req, res) => {
  try {
    const { requestId } = req.params;

    const request = await prisma.mentorshipRequest.findFirst({
      where: {
        id: requestId,
        status: "ACCEPTED",
        OR: [
          { studentId: req.user.userId },
          { mentorId: req.user.userId },
        ],
      },
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Mentorship request not found or access denied",
      });
    }

    const sessions = await prisma.mentorshipSession.findMany({
      where: {
        mentorshipRequestId: requestId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      count: sessions.length,
      sessions,
    });
  } catch (error) {
    console.error("Get Session Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch sessions",
    });
  }
});

export default router;
