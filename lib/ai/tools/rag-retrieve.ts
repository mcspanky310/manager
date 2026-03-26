/**
 * RAG Retrieve Tool
 *
 * Searches the Dial-0 knowledge base for relevant information
 * using semantic similarity via the backend's vector store (Milvus/ChromaDB).
 */

import { tool } from "ai";
import { z } from "zod";
import { ragRetrieve } from "@/lib/ai/providers";

export const ragRetrieveTool = tool({
	description:
		"Search the Dial-0 knowledge base for relevant information using semantic search. Use this when the user asks about documentation, past projects, or stored information.",
	inputSchema: z.object({
		query: z.string().describe("The search query to find relevant information"),
		collection: z
			.string()
			.describe("The RAG collection to search. Default is 'switchboard_central'.")
			.default("switchboard_central"),
		topK: z
			.number()
			.describe("Number of results to return (default: 5)")
			.default(5),
	}),
	execute: async ({ query, collection, topK }) => {
		try {
			const results = await ragRetrieve({
				query,
				collection,
				topK,
			});

			// Format results for the LLM
			if (!results.chunks || results.chunks.length === 0) {
				return {
					found: false,
					message: "No relevant information found in the knowledge base.",
				};
			}

			return {
				found: true,
				collection,
				results: results.chunks.map((chunk: any, index: number) => ({
					id: index + 1,
					content: chunk.content || chunk.text,
					metadata: chunk.metadata || {},
					score: chunk.score,
				})),
			};
		} catch (error) {
			console.error("RAG retrieve error:", error);
			return {
				found: false,
				error:
					error instanceof Error
						? error.message
						: "Failed to search knowledge base",
			};
		}
	},
});
