// ── Default Model ─────────────────────────────────────────────────────────────
// Using local LM Studio model by default
export const DEFAULT_CHAT_MODEL = "lmstudio/qwen2.5-14b-instruct-q4_k_m";

// ── Title Generation Model ────────────────────────────────────────────────────
// Fast model for generating chat titles
export const titleModel = {
  id: "lmstudio/qwen2.5-7b-instruct",
  name: "Qwen2.5 7B Instruct",
  provider: "lmstudio",
  description: "Fast local model for title generation",
  gatewayOrder: [],
};

// ── Model Capabilities ────────────────────────────────────────────────────────
export type ModelCapabilities = {
  tools: boolean;
  vision: boolean;
  reasoning: boolean;
};

// ── Chat Models Configuration ─────────────────────────────────────────────────
export type ChatModel = {
  id: string;
  name: string;
  provider: string;
  description: string;
  gatewayOrder?: string[]; // Not used for local models, kept for compatibility
  reasoningEffort?: "none" | "minimal" | "low" | "medium" | "high";
};

/**
 * Local LM Studio models
 *
 * To see available models, visit: http://192.168.0.12:1234/v1/models
 * Or run: curl http://192.168.0.12:1234/v1/models
 *
 * Recommended models for LM Studio:
 * - Qwen2.5-14B-Instruct (Q4_K_M quantization) - Primary crew model
 * - Qwen2.5-7B-Instruct (Q4_K_M) - Fast fallback
 * - Mistral-Nemo-12B - General purpose
 */
export const chatModels: ChatModel[] = [
  {
    id: "lmstudio/qwen2.5-14b-instruct-q4_k_m",
    name: "Qwen2.5 14B Instruct",
    provider: "lmstudio",
    description: "Primary local model — balanced performance and quality",
    gatewayOrder: [],
  },
  {
    id: "lmstudio/qwen2.5-7b-instruct-q4_k_m",
    name: "Qwen2.5 7B Instruct",
    provider: "lmstudio",
    description: "Fast fallback model for quick responses",
    gatewayOrder: [],
  },
  {
    id: "lmstudio/mistral-nemo-12b-instruct",
    name: "Mistral Nemo 12B",
    provider: "lmstudio",
    description: "General purpose model with good reasoning",
    gatewayOrder: [],
  },
  // Fallback to cloud models if LM Studio is unavailable
  {
    id: "moonshotai/kimi-k2-0905",
    name: "Kimi K2 0905",
    provider: "moonshotai",
    description: "Cloud fallback — requires AI Gateway",
    gatewayOrder: ["baseten", "fireworks"],
  },
];

/**
 * Get capabilities for all models
 * For local models, we assume full tool support
 * For cloud models, we query the gateway
 */
export async function getCapabilities(): Promise<
  Record<string, ModelCapabilities>
> {
  const results = await Promise.all(
    chatModels.map(async (model) => {
      // Local LM Studio models — assume full capabilities
      if (model.provider === "lmstudio") {
        return [
          model.id,
          {
            tools: true,
            vision: false, // LM Studio vision depends on model
            reasoning: true,
          },
        ];
      }

      // Cloud models — query gateway
      try {
        const res = await fetch(
          `https://ai-gateway.vercel.sh/v1/models/${model.id}/endpoints`,
          { next: { revalidate: 86_400 } }
        );
        if (!res.ok) {
          return [model.id, { tools: false, vision: false, reasoning: false }];
        }

        const json = await res.json();
        const endpoints = json.data?.endpoints ?? [];
        const params = new Set(
          endpoints.flatMap(
            (e: { supported_parameters?: string[] }) =>
              e.supported_parameters ?? []
          )
        );
        const inputModalities = new Set(
          json.data?.architecture?.input_modalities ?? []
        );

        return [
          model.id,
          {
            tools: params.has("tools"),
            vision: inputModalities.has("image"),
            reasoning: params.has("reasoning"),
          },
        ];
      } catch {
        return [model.id, { tools: false, vision: false, reasoning: false }];
      }
    })
  );

  return Object.fromEntries(results);
}

// ── Demo Mode ─────────────────────────────────────────────────────────────────
export const isDemo = process.env.IS_DEMO === "1";

// ── Gateway Types (kept for cloud fallback) ───────────────────────────────────
type GatewayModel = {
  id: string;
  name: string;
  type?: string;
  tags?: string[];
};

export type GatewayModelWithCapabilities = ChatModel & {
  capabilities: ModelCapabilities;
};

export async function getAllGatewayModels(): Promise<
  GatewayModelWithCapabilities[]
> {
  try {
    const res = await fetch("https://ai-gateway.vercel.sh/v1/models", {
      next: { revalidate: 86_400 },
    });
    if (!res.ok) {
      return [];
    }

    const json = await res.json();
    return (json.data ?? [])
      .filter((m: GatewayModel) => m.type === "language")
      .map((m: GatewayModel) => ({
        id: m.id,
        name: m.name,
        provider: m.id.split("/")[0],
        description: "",
        capabilities: {
          tools: m.tags?.includes("tool-use") ?? false,
          vision: m.tags?.includes("vision") ?? false,
          reasoning: m.tags?.includes("reasoning") ?? false,
        },
      }));
  } catch {
    return [];
  }
}

/**
 * Get active models (filter out cloud models if LM Studio is configured)
 */
export function getActiveModels(): ChatModel[] {
  // If LM Studio is configured, prioritize local models
  if (process.env.LMSTUDIO_URL) {
    return chatModels.filter((m) => m.provider === "lmstudio");
  }
  return chatModels;
}

export const allowedModelIds = new Set(chatModels.map((m) => m.id));

export const modelsByProvider = chatModels.reduce(
  (acc, model) => {
    if (!acc[model.provider]) {
      acc[model.provider] = [];
    }
    acc[model.provider].push(model);
    return acc;
  },
  {} as Record<string, ChatModel[]>
);
