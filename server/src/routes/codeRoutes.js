
import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

const JUDGE0_URL = (
  process.env.JUDGE0_API_URL || "https://ce.judge0.com"
).replace(/\/$/, "");

const languageIds = {
  javascript: 63,
  python: 71,
  java: 62,
  cpp: 54,
  c: 50,
};

async function parseJudge0Response(response, stage) {
  const text = await response.text();

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      `Judge0 ${stage} returned non-JSON response. HTTP ${response.status}. Response: ${text.slice(0, 300)}`
    );
  }
}

router.post("/run", authMiddleware, async (req, res) => {
  try {
    const { code, language, stdin = "" } = req.body;

    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide code to execute.",
      });
    }

    if (code.length > 20000) {
      return res.status(400).json({
        success: false,
        message: "Code is too long. Maximum 20000 characters.",
      });
    }

    if (typeof stdin !== "string" || stdin.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Invalid input. Maximum 5000 characters.",
      });
    }

    const languageId = languageIds[language];

    if (!languageId) {
      return res.status(400).json({
        success: false,
        message: "Unsupported programming language.",
      });
    }

    const headers = {
      "Content-Type": "application/json",
    };

    if (process.env.JUDGE0_AUTH_TOKEN) {
      headers["X-Auth-Token"] = process.env.JUDGE0_AUTH_TOKEN;
    }

    const submissionResponse = await fetch(
      `${JUDGE0_URL}/submissions/?base64_encoded=false&wait=false`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          source_code: code,
          language_id: languageId,
          stdin,
          cpu_time_limit: 2,
          wall_time_limit: 5,
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    const submissionData = await parseJudge0Response(
      submissionResponse,
      "submission"
    );

    if (!submissionResponse.ok || !submissionData.token) {
      return res.status(502).json({
        success: false,
        message:
          submissionData.error || "Judge0 could not accept the submission.",
      });
    }

    const token = submissionData.token;

    for (let attempt = 0; attempt < 15; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const resultResponse = await fetch(
        `${JUDGE0_URL}/submissions/${token}?base64_encoded=false`,
        {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(15000),
        }
      );

      const result = await parseJudge0Response(
        resultResponse,
        "result polling"
      );

      if (!resultResponse.ok) {
        return res.status(502).json({
          success: false,
          message: "Unable to fetch execution result.",
        });
      }

      if (result.status?.id > 2) {
        return res.status(200).json({
          success: true,
          output: result.stdout || "",
          error:
            result.stderr ||
            result.compile_output ||
            result.message ||
            "",
          status: result.status.description,
          executionTime: result.time,
          memory: result.memory,
        });
      }
    }

    return res.status(202).json({
      success: false,
      pending: true,
      message: "Execution is taking longer than expected. Please try again.",
    });
  } catch (error) {
    console.error("Code Execution Error:", error);

    return res.status(500).json({
      success: false,
      message: "Code execution service is currently unavailable.",
    });
  }
});

export default router;
