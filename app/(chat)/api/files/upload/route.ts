import { put } from "@vercel/blob";
import { NextResponse } from "next/server";

import { auth } from "@/app/(auth)/auth";
import { ingestDocument } from "@/lib/ai/providers";

export async function POST(request: Request) {
	const session = await auth();

	if (!session) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	if (request.body === null) {
		return new Response("Request body is empty", { status: 400 });
	}

	try {
		const formData = await request.formData();
		const file = formData.get("file") as File;
		const ingestIntoRag = formData.get("ingest") === "true";
		const ragCollection =
			(formData.get("collection") as string) || "switchboard_central";

		if (!file) {
			return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
		}

		// Validate file size
		if (file.size > 10 * 1024 * 1024) {
			return NextResponse.json(
				{ error: "File size should be less than 10MB" },
				{ status: 400 }
			);
		}

		// Validate file type
		const allowedTypes = [
			"image/jpeg",
			"image/png",
			"application/pdf",
			"text/plain",
			"text/markdown",
		];
		const allowedExtensions = [".pdf", ".txt", ".md", ".fountain"];
		const hasValidType =
			allowedTypes.some((type) => file.type.includes(type)) ||
			allowedExtensions.some((ext) => file.name.toLowerCase().endsWith(ext));

		if (!hasValidType) {
			return NextResponse.json(
				{ error: "File type should be JPEG, PNG, PDF, TXT, MD, or Fountain" },
				{ status: 400 }
			);
		}

		const filename = file.name;
		const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
		const fileBuffer = await file.arrayBuffer();

		// Upload to blob storage
		try {
			const data = await put(`${safeName}`, fileBuffer, {
				access: "public",
			});

			// Optionally ingest into RAG knowledge base
			if (ingestIntoRag) {
				try {
					const ragResult = await ingestDocument(file, ragCollection);

					return NextResponse.json({
						...data,
						ragIngest: {
							success: true,
							collection: ragCollection,
							documentId: ragResult.document_id || ragResult.id,
							chunks: ragResult.chunks || 0,
						},
					});
				} catch (ragError) {
					console.error("RAG ingest failed:", ragError);
					// Return blob upload success but note RAG failure
					return NextResponse.json({
						...data,
						ragIngest: {
							success: false,
							error:
								ragError instanceof Error
									? ragError.message
									: "RAG ingest failed",
						},
					});
				}
			}

			return NextResponse.json(data);
		} catch (_error) {
			return NextResponse.json({ error: "Upload failed" }, { status: 500 });
		}
	} catch (_error) {
		return NextResponse.json(
			{ error: "Failed to process request" },
			{ status: 500 }
		);
	}
}
