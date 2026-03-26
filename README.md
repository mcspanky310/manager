# Dial-0 Manager — Local AI Chatbot with RAG

A local-first AI chatbot integrated with the Dial-0 backend for RAG (Retrieval-Augmented Generation) and LM Studio for LLM inference.

## Features

- **Local LLM Inference**: Powered by LM Studio running on your LAN
- **RAG Integration**: Connect to Dial-0 backend for knowledge base search
- **Document Ingestion**: Upload PDFs, TXT, MD, and Fountain files to the knowledge base
- **Artifact Support**: Create and edit documents, code, and spreadsheets alongside chat
- **Privacy-First**: All data stays on your local network

## Architecture

```
┌─────────────────┐
│   Browser       │
│  localhost:3000 │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│  dial0_manager (Next.js App)            │
│  - LM Studio provider (@ai-sdk/openai)  │
│  - RAG tools (fetch to backend)         │
│  - Local Postgres (Drizzle ORM)         │
└────────┬────────────────┬────────────────┘
         │                │
         │                │
         ▼                ▼
┌────────────────┐  ┌─────────────────────────┐
│  LM Studio     │  │  Dial-0 Backend         │
│  192.168.0.3   │  │  192.168.0.16:8000      │
│  :9000         │  │  (dial0-server VM)      │
│                │  │                         │
│  - MLX-LM      │  │  - RAG retrieve         │
│  - mac-studio-ai│ │  - Document ingest      │
│  - Dispatcher  │  │  - Milvus (192.168.0.118)│
└────────────────┘  └─────────────────────────┘
```

**See [NETWORK.md](../../03_documentation/z_archives/_current_docs/NETWORK.md) for complete IP inventory.**

## Prerequisites

1. **LM Studio** running on your network
   - Install from [lmstudio.ai](https://lmstudio.ai)
   - Download models (recommended: Qwen2.5-14B-Instruct-Q4_K_M)
   - Start server: `lms server start --port 1234 --host 0.0.0.0`

2. **Dial-0 Backend** running
   - Backend must expose `/api/v1/brain/rag/*` endpoints
   - Milvus or ChromaDB configured
   - PostgreSQL and Redis running

3. **Local PostgreSQL** (optional, for chat history)
   - Can use existing Dial-0 Postgres instance
   - Or run separate instance for chatbot

## Setup

### 1. Install Dependencies

```bash
cd /Users/spanky/dial-0-dev/01_dev/dial-0_manager
pnpm install
```

### 2. Configure Environment Variables

Edit `.env.local`:

```bash
# ── Auth ───────────────────────────────────────────────────────────────────────
AUTH_SECRET=GfHdZmCM/OZr9CJVUSiTSIWNI2xXIzZMZXAUU/RAL4Y=
NEXTAUTH_URL=http://localhost:3000

# ── LM Studio ──────────────────────────────────────────────────────────────────
# LM Studio runs on Sage (192.168.0.12)
LMSTUDIO_URL=http://192.168.0.12:1234

# ── Dial-0 Backend ─────────────────────────────────────────────────────────────
# Backend serves RAG, embeddings, document ingest
DIAL0_API_URL=http://localhost:8000
# OR if backend on Mac Studio:
# DIAL0_API_URL=http://192.168.0.3:9000

# ── PostgreSQL ─────────────────────────────────────────────────────────────────
POSTGRES_URL=postgres://postgres:changethis@localhost:5434/manager

# ── Redis ──────────────────────────────────────────────────────────────────────
REDIS_URL=redis://localhost:6380/1
```

### 3. Setup Database

```bash
pnpm db:migrate
```

### 4. Start Development Server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

### Chat with Local LLM

1. Select a model from the dropdown (e.g., "Qwen2.5 14B Instruct")
2. Start chatting — all inference happens on LM Studio

### Search Knowledge Base (RAG)

The chatbot automatically uses RAG when you ask about:
- Dial-0 documentation
- Switchboard features
- Operator admin panel
- Technical architecture

**Example queries:**
- "How does the Film Crew agent work?"
- "What are the 8 rooms in the studio?"
- "Explain the asset lineage DAG"

### List Available Collections

Ask: "What knowledge bases are available?"

The chatbot will call `listCollections` tool to show you all RAG collections.

### Upload Documents to Knowledge Base

1. Click the upload button in the chat interface
2. Select a file (PDF, TXT, MD, Fountain)
3. Check "Ingest into RAG" option
4. Choose collection (default: `switchboard_central`)

The document will be:
1. Uploaded to blob storage
2. Ingested into the RAG knowledge base via Dial-0 backend
3. Available for semantic search immediately

## Available Models

Default models configured in `lib/ai/models.ts`:

| Model | Description | VRAM |
|-------|-------------|------|
| Qwen2.5-14B-Instruct-Q4_K_M | Primary model | ~16GB |
| Qwen2.5-7B-Instruct-Q4_K_M | Fast fallback | ~10GB |
| Mistral-Nemo-12B-Instruct | General purpose | ~12GB |

To see available models on your LM Studio instance:

```bash
curl http://192.168.0.12:1234/v1/models
```

## RAG Collections

Default collection: `switchboard_central`

Other collections can be created via Dial-0 Operator panel or API:

```bash
curl -X POST http://localhost:8000/api/v1/brain/rag/collections \
  -H "Content-Type: application/json" \
  -d '{"name": "my_custom_collection"}'
```

## Troubleshooting

### LM Studio Connection Failed

1. Verify LM Studio is running:
   ```bash
   curl http://192.168.0.12:1234/v1/models
   ```

2. Check firewall settings on LM Studio machine
3. Ensure LM Studio is bound to `0.0.0.0`, not just `localhost`

### RAG Retrieve Returns No Results

1. Check if collections exist:
   ```bash
   curl http://localhost:8000/api/v1/brain/rag/collections
   ```

2. Verify documents are ingested:
   ```bash
   curl http://localhost:8000/api/v1/brain/rag/collections/switchboard_central/chunks
   ```

3. Try different query terms

### Backend Connection Failed

1. Verify backend is running:
   ```bash
   curl http://localhost:8000/api/v1/brain/health
   ```

2. Check CORS settings in backend allow `localhost:3000`

3. Update `DIAL0_API_URL` in `.env.local` to correct IP

## Advanced Configuration

### Use Different LM Studio Model

Edit `lib/ai/models.ts`:

```typescript
export const DEFAULT_CHAT_MODEL = "lmstudio/your-model-name";
```

### Add Custom RAG Collection

Update `lib/ai/tools/rag-retrieve.ts` default collection:

```typescript
collection: z.string().default("my_custom_collection")
```

### Disable RAG Tools

Remove from `experimental_activeTools` and `tools` object in `app/(chat)/api/chat/route.ts`.

## Project Structure

```
dial0_manager/
├── app/
│   └── (chat)/
│       ├── api/
│       │   ├── chat/route.ts          # Main chat endpoint with RAG tools
│       │   └── files/upload/route.ts  # File upload with RAG ingest
│       └── page.tsx                    # Chat UI
├── lib/
│   └── ai/
│       ├── models.ts                   # LM Studio model configuration
│       ├── providers.ts                # LM Studio + RAG providers
│       ├── prompts.ts                  # System prompts with RAG instructions
│       └── tools/
│           ├── rag-retrieve.ts         # RAG search tool
│           ├── list-collections.ts     # List RAG collections tool
│           └── ingest-document.ts      # Document ingestion tool
└── .env.local                          # Environment configuration
```

## Related Documentation

- [Dial-0 Backend AGENTS.md](../../dial-0/AGENTS.md)
- [LM Studio Service Docs](../../dial-0/documentation/02_operator/services/lm-studio.md)
- [RAG Architecture](../../dial-0/documentation/05_implementation-plan/IMPLEMENTATION_PHASE_1_SYSTEM_ARCHITECTURE.md)

## License

MIT
