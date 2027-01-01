// Google Gemini Vision integration for prescription verification:
// (1) detecting readability and physician names at upload time, and
// (2) confirming required prescription medicines are listed at checkout time.
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";

export interface GeminiDoctorDetectionResult {
  outcome: "auto_approved" | "declined" | "error";
  statusLabel: string;
  detectedDoctorName?: string;
  declineReason?: string;
}

interface GeminiJsonResponse {
  readable?: boolean;
  doctorNameDetected?: boolean;
  doctorName?: string | null;
  reason?: string;
}

/**
 * Backend helper: clean json text.
 */
function cleanJsonText(raw: string): string {
  // Strip optional Markdown code fences (```json ... ```) before JSON.parse.
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

// Memoizes the most recently successful Gemini model name across requests to minimize fallback latency.
let cachedWorkingModel: string | null = null;

/**
 * Backend helper: call gemini model.
 */
async function callGeminiModel(
  model: string,
  prompt: string,
  imageBuffer: Buffer,
  mimeType: string
) {
  // Send prompt + base64-encoded image to Gemini's generateContent endpoint with JSON response mode.
  const normalizedModel = model.replace(/^models\//, "");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    normalizedModel
  )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

  return fetch(endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: imageBuffer.toString("base64"),
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });
}

/**
 * Backend helper: discover available flash models.
 */
async function discoverAvailableFlashModels(): Promise<string[]> {
  // Query the Gemini models list as a last-resort fallback when configured/default models fail.
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
        env.GEMINI_API_KEY
      )}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: {
        name: string;
        supportedGenerationMethods?: string[];
      }[];
    };
    const supported = (data.models ?? [])
      .filter((m) =>
        m.supportedGenerationMethods?.includes("generateContent")
      )
      .map((m) => m.name.replace(/^models\//, ""))
      .filter((name) => name.includes("gemini"));

    // Prioritize fast Flash variants ahead of other Gemini models (cap at 5 candidates).
    const flashModels = supported.filter((n) => n.includes("flash"));
    const otherModels = supported.filter((n) => !n.includes("flash"));
    return [...flashModels, ...otherModels].slice(0, 5);
  } catch {
    return [];
  }
}

/**
 * Backend helper: detect doctor name with gemini. Used in: prescription.service.ts.
 */
export async function detectDoctorNameWithGemini(
  imageBuffer: Buffer,
  mimeType: string
): Promise<GeminiDoctorDetectionResult> {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(
      "Google Gemini API is not configured. Please set GEMINI_API_KEY in backend/.env.",
      500
    );
  }

  // Structured prompt instructing Gemini to validate image clarity and extract the doctor's name.
  const prompt = [
    "You are analyzing an uploaded medical prescription image.",
    "Task: Check if the image is readable and whether a Doctor Name (e.g. Dr. ..., Prof. Dr. ..., MBBS/MD physician name) is visible.",
    "Return ONLY valid JSON matching this exact schema:",
    '{ "readable": boolean, "doctorNameDetected": boolean, "doctorName": string | null, "reason": string }',
    "Rules:",
    "- If the image is blurry, blank, or not readable, set readable=false, doctorNameDetected=false, doctorName=null, and explain why in reason.",
    "- If a doctor name is clearly visible, set readable=true, doctorNameDetected=true, doctorName to the detected name, and reason to 'Doctor name detected'.",
    "- If readable but no doctor name is found, set readable=true, doctorNameDetected=false, doctorName=null, and explain in reason.",
  ].join("\n");

    // Deduplicated ordered list of candidate models starting with any cached working model.
    const initialModels = Array.from(
      new Set(
        [
          cachedWorkingModel,
          env.GEMINI_MODEL,
          "gemini-3.5-flash-lite",
          "gemini-3.8-flash",
          "gemini-flash-latest",
        ].filter((m): m is string => Boolean(m))
      )
    );

    try {
      let response: Response | null = null;
    let lastStatus = 0;
    let lastErrorText = "";

    // Try each candidate model until one succeeds (stop immediately on auth errors 401/403).
    for (const model of initialModels) {
      try {
        const res = await callGeminiModel(model, prompt, imageBuffer, mimeType);
        if (res.ok) {
          cachedWorkingModel = model;
          response = res;
          break;
        }
        lastStatus = res.status;
        lastErrorText = await res.text().catch(() => "");
        console.error(`[Gemini] Model "${model}" failed (${lastStatus}):`, lastErrorText);
        // Continue trying fallback models on 400, 404, 429, 500, 503, etc.
        if (lastStatus === 401 || lastStatus === 403) break;
      } catch (modelErr) {
        console.error(`[Gemini] Model "${model}" threw error:`, modelErr);
      }
    }

    // If all initial models failed (and not due to invalid API key), dynamically discover available models.
    if (!response && lastStatus !== 401 && lastStatus !== 403) {
      const discovered = await discoverAvailableFlashModels();
      for (const model of discovered) {
        if (initialModels.includes(model)) continue;
        try {
          const res = await callGeminiModel(model, prompt, imageBuffer, mimeType);
          if (res.ok) {
            cachedWorkingModel = model;
            response = res;
            break;
          }
          lastStatus = res.status;
          lastErrorText = await res.text().catch(() => "");
        } catch (modelErr) {
          console.error(`[Gemini] Model "${model}" threw error:`, modelErr);
        }
      }
    }

    // Surface an "error" outcome when no model succeeded so the user can retry analysis.
    if (!response) {
      let apiMsg = "";
      try {
        const errJson = JSON.parse(lastErrorText) as {
          error?: { message?: string };
        };
        apiMsg = errJson.error?.message ?? "";
      } catch {
        apiMsg = "";
      }

      return {
        outcome: "error",
        statusLabel: "AI Verification Error (Retry Required)",
        declineReason:
          env.NODE_ENV !== "production" && apiMsg
            ? `Gemini AI error (${lastStatus}): ${apiMsg}`
            : "AI service could not analyze the prescription right now. Please retry or re-upload.",
      };
    }

    const data = (await response.json()) as {
      candidates?: {
        content?: { parts?: { text?: string }[] };
      }[];
    };

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return {
        outcome: "error",
        statusLabel: "AI Verification Error (Retry Required)",
        declineReason:
          "No analysis result returned from AI. Please retry or upload a clearer photo.",
      };
    }

    // Parse the structured JSON verdict and map it to PharmaLink's prescription status outcomes.
    const parsed = JSON.parse(cleanJsonText(rawText)) as GeminiJsonResponse;

    if (!parsed.readable) {
      return {
        outcome: "declined",
        statusLabel: "Declined (Unreadable)",
        declineReason:
          parsed.reason ||
          "The uploaded prescription image is unreadable or blurry. Please upload a clearer photo.",
      };
    }

    const doctorName = parsed.doctorName?.trim();
    if (parsed.doctorNameDetected && doctorName) {
      return {
        outcome: "auto_approved",
        statusLabel: "Auto Approved (Name Detected)",
        detectedDoctorName: doctorName,
      };
    }

    return {
      outcome: "declined",
      statusLabel: "Declined (No Doctor Name Detected)",
      declineReason:
        parsed.reason ||
        "No doctor name could be detected on this prescription. Please re-upload a prescription clearly showing the doctor's name.",
    };
  } catch (error) {
    console.error("[Gemini] Unexpected error:", error);
    return {
      outcome: "error",
      statusLabel: "AI Verification Error (Retry Required)",
      declineReason:
        "An error occurred while analyzing the prescription. Please retry or re-upload.",
    };
  }
}

export interface PrescriptionMedicineCheckResult {
  allFound: boolean;
  matchedMedicines: string[];
  missingMedicines: string[];
  errorMessage?: string;
}

/**
 * Verifies whether all prescription-required medicines in a cart/order
 * are present in the selected prescription image using Gemini Vision.
 */
export async function verifyMedicinesInPrescriptionWithGemini(
  imageUrl: string,
  requiredMedicines: { name: string; genericName: string; strength: string }[]
): Promise<PrescriptionMedicineCheckResult> {
  // Short-circuit when no prescription-restricted medicines are in the order.
  if (requiredMedicines.length === 0) {
    return { allFound: true, matchedMedicines: [], missingMedicines: [] };
  }

  if (!env.GEMINI_API_KEY) {
    return {
      allFound: false,
      matchedMedicines: [],
      missingMedicines: requiredMedicines.map((m) => m.name),
      errorMessage:
        "Google Gemini API is not configured to verify prescription medicines.",
    };
  }

  try {
    // Download the previously uploaded prescription image from Cloudinary for vision inspection.
    const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(12000) });
    if (!imgRes.ok) {
      return {
        allFound: false,
        matchedMedicines: [],
        missingMedicines: requiredMedicines.map((m) => m.name),
        errorMessage:
          "Could not load the selected prescription image for medicine verification.",
      };
    }

    const mimeType = imgRes.headers.get("content-type") || "image/jpeg";
    const imageBuffer = Buffer.from(await imgRes.arrayBuffer());

    // Format each required medicine with brand, generic, and strength for flexible matching.
    const medListText = requiredMedicines
      .map(
        (m, idx) =>
          `${idx + 1}. Brand: "${m.name}", Generic: "${m.genericName}", Strength: "${m.strength}"`
      )
      .join("\n");

    const prompt = [
      "You are a licensed pharmacist verifying a medical prescription image for an online pharmacy order.",
      "Check whether EACH of the following required medicines (matching either its Brand name OR its Generic name, even with minor spelling variations or handwriting) is clearly prescribed on this prescription image:",
      medListText,
      "",
      "Return ONLY valid JSON matching this exact schema:",
      '{ "allFound": boolean, "matchedMedicines": string[], "missingMedicines": string[] }',
      "Rules:",
      "- Put each required medicine's Brand name in matchedMedicines if it (or its generic equivalent) is found in the prescription.",
      "- Put each required medicine's Brand name in missingMedicines if it is NOT found in the prescription.",
      "- Set allFound=true ONLY if missingMedicines is empty.",
    ].join("\n");

    const modelsToTry = Array.from(
      new Set(
        [
          cachedWorkingModel,
          env.GEMINI_MODEL,
          "gemini-3.5-flash-lite",
          "gemini-3.8-flash",
          "gemini-flash-latest",
        ].filter((m): m is string => Boolean(m))
      )
    );

    // Attempt configured/cached models first, then fall back to discovered Flash models.
    let response: Response | null = null;
    let lastStatus = 0;
    for (const model of modelsToTry) {
      try {
        const res = await callGeminiModel(model, prompt, imageBuffer, mimeType);
        if (res.ok) {
          cachedWorkingModel = model;
          response = res;
          break;
        }
        lastStatus = res.status;
        if (lastStatus === 401 || lastStatus === 403) break;
      } catch (modelErr) {
        console.error(`[Gemini] Medicine check model "${model}" threw:`, modelErr);
      }
    }

    if (!response && lastStatus !== 401 && lastStatus !== 403) {
      const discovered = await discoverAvailableFlashModels();
      for (const model of discovered) {
        if (modelsToTry.includes(model)) continue;
        try {
          const res = await callGeminiModel(model, prompt, imageBuffer, mimeType);
          if (res.ok) {
            cachedWorkingModel = model;
            response = res;
            break;
          }
        } catch (modelErr) {
          console.error(`[Gemini] Medicine check model "${model}" threw:`, modelErr);
        }
      }
    }

    if (!response) {
      return {
        allFound: false,
        matchedMedicines: [],
        missingMedicines: requiredMedicines.map((m) => m.name),
        errorMessage:
          "AI service could not verify the medicines in your prescription right now. Please try again.",
      };
    }

    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return {
        allFound: false,
        matchedMedicines: [],
        missingMedicines: requiredMedicines.map((m) => m.name),
        errorMessage:
          "No verification result returned from AI. Please try again or upload a clearer prescription.",
      };
    }

    // Parse and normalize arrays, enforcing allFound only when no medicines are missing.
    const parsed = JSON.parse(cleanJsonText(rawText)) as {
      allFound?: boolean;
      matchedMedicines?: string[];
      missingMedicines?: string[];
    };

    const missing = Array.isArray(parsed.missingMedicines)
      ? parsed.missingMedicines
      : [];
    const matched = Array.isArray(parsed.matchedMedicines)
      ? parsed.matchedMedicines
      : [];
    const allFound = Boolean(parsed.allFound) && missing.length === 0;

    return {
      allFound,
      matchedMedicines: matched,
      missingMedicines: missing,
    };
  } catch (err) {
    console.error("[Gemini] Medicine check error:", err);
    return {
      allFound: false,
      matchedMedicines: [],
      missingMedicines: requiredMedicines.map((m) => m.name),
      errorMessage:
        "Failed to verify medicines in your prescription. Please try again.",
    };
  }
}
