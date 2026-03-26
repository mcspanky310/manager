import { createOpenAI } from "@ai-sdk/openai";
import { customProvider, gateway } from "ai";
import { isTestEnvironment } from "../constants";
import { titleModel } from "./models";

// ── LM Studio Provider ────────────────────────────────────────────────────────
// OpenAI-compatible API for local LLM inference
// Runs on Sage (192.168.0.12:1234)
const lmStudio = process.env.LMSTUDIO_URL
  ? createOpenAI({
      baseURL: `${process.env.LMSTUDIO_URL}/v1`,
      apiKey: "not-needed", // LM Studio doesn't require authentication
    })
  : null;

// ── Dial-0 Backend Provider ───────────────────────────────────────────────────
// For RAG, embeddings, and agent tools via brain proxy
// We'll use direct fetch calls to the backend API
export const dial0ApiUrl = process.env.DIAL0_API_URL || "http://localhost:8000";

export const myProvider = isTestEnvironment
  ? (() => {
      const { chatModel, titleModel } = require("./models.mock");
      return customProvider({
        languageModels: {
          "chat-model": chatModel,
          "title-model": titleModel,
        },
      });
    })()
  : null;

export function getLanguageModel(modelId: string) {
  if (isTestEnvironment && myProvider) {
    return myProvider.languageModel(modelId);
  }

  // For LM Studio models, use the lmStudio provider
  // Model ID format: "lmstudio/<model-name>" or just "<model-name>"
  const modelName = modelId.replace("lmstudio/", "");

  if (lmStudio) {
    return lmStudio(modelName);
  }

  // Fallback to gateway if LM Studio is not configured
  return gateway.languageModel(modelId);
}

export function getTitleModel() {
  if (isTestEnvironment && myProvider) {
    return myProvider.languageModel("title-model");
  }

  // For title generation, we can use a fast local model if available
  // Otherwise fall back to gateway
  if (lmStudio && process.env.USE_LMSTUDIO_FOR_TITLE) {
    return lmStudio("title-model");
  }

  return gateway.languageModel(titleModel.id);
}

/**
 * Call Dial-0 backend RAG API
 */
export async function ragRetrieve(options: {
  collection: string;
  query: string;
  topK?: number;
}): Promise<any> {
  const response = await fetch(`${dial0ApiUrl}/api/v1/brain/rag/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      collection: options.collection,
      query: options.query,
      top_k: options.topK ?? 5,
    }),
  });

  if (!response.ok) {
    const error = await response.text().catch(() => "Unknown error");
    throw new Error(`RAG retrieve failed: ${response.status} ${error}`);
  }

  return response.json();
}

/**
 * List available RAG collections from Dial-0 backend
 */
export async function listRagCollections(): Promise<any> {
  const response = await fetch(`${dial0ApiUrl}/api/v1/brain/rag/collections`);

  if (!response.ok) {
    throw new Error(`Failed to list collections: ${response.status}`);
  }

  return response.json();
}

/**
 * Ingest a document into RAG collection via Dial-0 backend
 */
export async function ingestDocument(
  file: File,
  collection = "switchboard_central"
): Promise<any> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${dial0ApiUrl}/api/v1/brain/ingest?collection=${encodeURIComponent(collection)}`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    const error = await response.text().catch(() => "Unknown error");
    throw new Error(`Document ingest failed: ${response.status} ${error}`);
  }

  return response.json();
}
