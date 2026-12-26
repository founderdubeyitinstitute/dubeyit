import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ fileId: string }> }
) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { fileId } = await context.params;
    const cleanId = fileId.replace(/[^A-Za-z0-9_-]/g, "");
    if (!cleanId) {
      return NextResponse.json({ error: "Invalid file ID" }, { status: 400 });
    }

    const snap = await db.collection("uploaded_files").doc(cleanId).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const file = snap.data() as {
      uid: string;
      fileName?: string;
      mimeType?: string;
      dataUrl?: string;
    };

    if (file.uid !== decoded.uid && decoded.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: You can only view your own uploaded files." },
        { status: 403 }
      );
    }

    const dataUrl = file.dataUrl || "";
    const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
    if (!match) {
      return NextResponse.json({ error: "Corrupted file data." }, { status: 500 });
    }

    const mimeType = file.mimeType || match[1] || "application/octet-stream";
    const buffer = Buffer.from(match[2], "base64");
    const safeName = (file.fileName || "document").replace(/[^a-zA-Z0-9._-]/g, "_");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    console.error("[Portal File GET Error]", err);
    return NextResponse.json({ error: "Failed to retrieve file." }, { status: 500 });
  }
}
