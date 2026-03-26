/**
 * Ingest Document Tool
 *
 * Uploads documents to the Dial-0 knowledge base for RAG.
 * Supports PDF, TXT, and Fountain format files.
 */

import { tool } from "ai";
import { z } from "zod";
import { ingestDocument } from "@/lib/ai/providers";

export const ingestDocumentTool = tool({
	description:
		"Ingest a document into the Dial-0 knowledge base for future RAG searches. Use this when the user wants to add documentation, scripts, or reference materials to the knowledge base.",
	inputSchema: z.object({
		fileUrl: z.string().describe("URL or path to the file to ingest"),
		fileName: z.string().describe("Name of the file being ingested"),
		collection: z
			.string()
			.describe("The RAG collection to ingest into. Default is 'switchboard_central'.")
			.default("switchboard_central"),
	}),
	execute: async ({ fileUrl, fileName, collection }) => {
		try {
			// Fetch the file from the URL
			const response = await fetch(fileUrl);
			if (!response.ok) {
				throw new Error(`Failed to fetch file: ${response.status}`);
			}

			const blob = await response.blob();
			const file = new File([blob], fileName, {
				type: response.headers.get("content-type") || "application/octet-stream",
			});

			const result = await ingestDocument(file, collection);

			return {
				success: true,
				collection,
				fileName,
				message: `Successfully ingested "${fileName}" into ${collection}`,
				documentId: result.document_id || result.id,
				chunks: result.chunks || 0,
			};
		} catch (error) {
			console.error("Document ingest error:", error);
			return {
				success: false,
				error:
					error instanceof Error
						? error.message
						: "Failed to ingest document",
			};
		}
	},
});
