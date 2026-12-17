
import express from "express";
import prisma from "../db.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// 1. Student sends a mentorship request
router.post("/", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "STUDENT") {
      return res.status(403).json({
        success: false,
        message: "Only students can send mentorship requests",
      });
    }

    const { mentorId } = req.body;

    if (!mentorId) {
      return res.status(400).json({
        success: false,
        message: "Mentor ID is required",
      });
    }

    const mentor = await prisma.user.findFirst({
      where: {
        id: mentorId,
        role: "MENTOR",
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (!mentor) {
      return res.status(404).json({
        success: false,
        message: "Mentor not found",
      });
    }

    const existingRequest = await prisma.mentorshipRequest.findFirst({
      where: {
        studentId: req.user.userId,
        mentorId,
        status: {
          in: ["PENDING", "ACCEPTED"],
        },
      },
    });

    if (existingRequest) {
      return res.status(409).json({
        success: false,
        message: "You already have a pending or accepted request with this mentor",
      });
    }

    const request = await prisma.mentorshipRequest.create({
      data: {
        studentId: req.user.userId,
        mentorId,
      },
      select: {
        id: true,
        studentId: true,
        mentorId: true,
        status: true,
        createdAt: true,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Mentorship request sent successfully!",
      request,
    });
  } catch (error) {
    console.error("Mentorship Request Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send mentorship request",
    });
  }
});


// 2. Student gets their own mentorship requests
router.get("/my-requests", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "STUDENT") {
      return res.status(403).json({
        success: false,
        message: "Only students can view their requests",
      });
    }

    const requests = await prisma.mentorshipRequest.findMany({
      where: {
        studentId: req.user.userId,
      },
      include: {
        mentor: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    console.error("Student Requests Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch your requests",
    });
  }
});


// 3. Mentor gets incoming mentorship requests
router.get("/", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "MENTOR") {
      return res.status(403).json({
        success: false,
        message: "Only mentors can view incoming requests",
      });
    }

    const requests = await prisma.mentorshipRequest.findMany({
      where: {
        mentorId: req.user.userId,
      },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    console.error("Incoming Requests Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch incoming requests",
    });
  }
});


// 4. Mentor accepts or rejects a mentorship request
router.patch("/:requestId", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "MENTOR") {
      return res.status(403).json({
        success: false,
        message: "Only mentors can update requests",
      });
    }

    const { requestId } = req.params;
    const { status } = req.body;

    if (!["ACCEPTED", "REJECTED"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be ACCEPTED or REJECTED",
      });
    }

    const existingRequest = await prisma.mentorshipRequest.findFirst({
      where: {
        id: requestId,
        mentorId: req.user.userId,
      },
    });

    if (!existingRequest) {
      return res.status(404).json({
        success: false,
        message: "Mentorship request not found",
      });
    }

    if (existingRequest.status !== "PENDING") {
      return res.status(409).json({
        success: false,
        message: "This request has already been processed",
      });
    }

    const updatedRequest = await prisma.mentorshipRequest.update({
      where: {
        id: requestId,
      },
      data: {
        status,
      },
      select: {
        id: true,
        studentId: true,
        mentorId: true,
        status: true,
        updatedAt: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Mentorship request ${status.toLowerCase()} successfully!`,
      request: updatedRequest,
    });
  } catch (error) {
    console.error("Request Update Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update mentorship request",
    });
  }
});

export default router;
