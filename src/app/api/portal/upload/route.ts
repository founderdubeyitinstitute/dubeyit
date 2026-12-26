import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { sanitizeText } from "@/lib/utils";

const MAX_DATA_URL_LENGTH = 940_000; // safely below Firestore 1 MB document limit

export async function POST(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized: Please sign in first." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      folder?: string;
      fieldKey?: string;
      fileName?: string;
      mimeType?: string;
      dataUrl?: string;
    };

    const folder = body.folder === "payment_proofs" ? "payment_proofs" : "kyc_docs";
    const fieldKey = sanitizeText(String(body.fieldKey || "file")).slice(0, 60);
    const fileName = sanitizeText(String(body.fileName || "upload")).slice(0, 120);
    const mimeType = String(body.mimeType || "").trim().toLowerCase();
    const dataUrl = String(body.dataUrl || "").trim();

    if (!dataUrl.startsWith("data:")) {
      return NextResponse.json({ error: "Invalid file payload (expected Data URL)." }, { status: 400 });
    }

    const isAllowedMime =
      mimeType.startsWith("image/") || mimeType === "application/pdf";
    if (!isAllowedMime) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP images or PDF files are allowed." },
        { status: 400 }
      );
    }

    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      return NextResponse.json(
        {
          error:
            "Compressed file is still too large for free storage (max ~650 KB PDF / compressed image). Please upload a smaller file.",
        },
        { status: 413 }
      );
    }

    const docRef = db.collection("uploaded_files").doc();
    await docRef.set({
      id: docRef.id,
      uid: decoded.uid,
      folder,
      fieldKey,
      fileName,
      mimeType,
      dataUrl,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      ok: true,
      fileId: docRef.id,
      url: `/api/portal/files/${docRef.id}`,
    });
  } catch (err) {
    console.error("[Portal Upload POST Error]", err);
    return NextResponse.json({ error: "Failed to save uploaded file." }, { status: 500 });
  }
}
