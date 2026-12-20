
import express from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

const ONLINECOMPILER_URL =
  "https://api.onlinecompiler.io/api/run-code-sync/";

const languageCompilers = {
  javascript: "nodejs-24",
  python: "python-3.14",
  java: "openjdk-25",
  cpp: "g++-15",
  c: "gcc-15",
};

router.post("/run", authMiddleware, async (req, res) => {
  try {
    const { code, language, stdin = "" } = req.body || {};

    if (!code || typeof code !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide valid code.",
      });
    }

    if (Buffer.byteLength(code, "utf8") > 100 * 1024) {
      return res.status(400).json({
        success: false,
        message: "Code size exceeds the 100 KB limit.",
      });
    }

    if (typeof stdin !== "string") {
      return res.status(400).json({
        success: false,
        message: "Input must be a string.",
      });
    }

    const compiler = languageCompilers[language];

    if (!compiler) {
      return res.status(400).json({
        success: false,
        message: "Unsupported programming language.",
      });
    }

    const apiKey = process.env.ONLINECOMPILER_API_KEY;

    if (!apiKey) {
      return res.status(503).json({
        success: false,
        message: "Code execution API key is not configured.",
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 27000);

    let response;

    try {
      response = await fetch(ONLINECOMPILER_URL, {
        method: "POST",
        headers: {
          Authorization: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          compiler,
          code,
          input: stdin,
          time_limit: 10,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const responseText = await response.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch {
      console.error(
        "OnlineCompiler returned a non-JSON response:",
        response.status,
        responseText.slice(0, 300)
      );

      return res.status(502).json({
        success: false,
        message: "Code execution service returned an invalid response.",
      });
    }

    if (!response.ok) {
      console.error("OnlineCompiler API error:", response.status, result);

      return res.status(502).json({
        success: false,
        message:
          result.error || "Code execution service is currently unavailable.",
      });
    }

    return res.status(200).json({
      success: true,
      output: result.output || "",
      error: result.error || "",
      status: result.status || "completed",
      exitCode: result.exit_code ?? null,
      executionTime: result.time ?? null,
      memory: result.memory ?? null,
    });
  } catch (error) {
    console.error("Code Execution Error:", error);

    if (error.name === "AbortError") {
      return res.status(504).json({
        success: false,
        message: "Code execution timed out. Please try again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Code execution service is currently unavailable.",
    });
  }
});

export default router;
