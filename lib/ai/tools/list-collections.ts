/**
 * List RAG Collections Tool
 *
 * Lists all available knowledge base collections in the Dial-0 backend.
 */

import { tool } from "ai";
import { z } from "zod";
import { listRagCollections } from "@/lib/ai/providers";

export const listCollectionsTool = tool({
	description:
		"List all available knowledge base collections. Use this to discover what information sources are available before searching.",
	inputSchema: z.object({}),
	execute: async () => {
		try {
			const collections = await listRagCollections();

			if (!collections.collections || collections.collections.length === 0) {
				return {
					message: "No collections found in the knowledge base.",
					collections: [],
				};
			}

			return {
				collections: collections.collections.map((col: any) => ({
					name: col.name,
					count: col.count || 0,
					description: col.description || "",
				})),
			};
		} catch (error) {
			console.error("List collections error:", error);
			return {
				error:
					error instanceof Error
						? error.message
						: "Failed to list collections",
				collections: [],
			};
		}
	},
});
