import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { feedbackSubmissionSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/utils";
import { getHomepageCMS } from "@/lib/site-content-server";
import type { FeedbackItem, FeedbackMediaType, FeedbackSubmission } from "@/types";

function roleToVertical(role: FeedbackSubmission["role"]): FeedbackItem["vertical"] {
  switch (role) {
    case "Student":
      return "Institute";
    case "Hardware Buyer":
      return "Store";
    case "College / Corporate":
      return "Corporate";
    default:
      return "Services";
  }
}

function detectMediaType(url: string): FeedbackMediaType {
  const clean = url.trim().toLowerCase();
  if (!clean) return "text";
  if (/\.(mp3|wav|m4a|ogg|aac)(\?.*)?$/.test(clean)) return "audio";
  if (
    clean.includes("youtube.com") ||
    clean.includes("youtu.be") ||
    clean.includes("vimeo.com") ||
    /\.(mp4|webm|mov)(\?.*)?$/.test(clean)
  ) {
    return "video";
  }
  return "video";
}

function revalidatePublicFeedbackPaths() {
  revalidatePath("/");
  revalidatePath("/institute");
  revalidatePath("/store");
  revalidatePath("/services");
  revalidatePath("/corporate");
  revalidatePath("/feedback");
}

/**
 * Public POST: Submit genuine feedback into Firestore `feedback_submissions` with `status: "pending"`.
 * Appears publicly ONLY after Admin explicitly approves in `/portal/admin` (Site Super-CMS -> Feedback).
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit({ key: `feedback:${ip}`, limit: 5, windowMs: 15 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Please wait ${limit.resetInSeconds}s before submitting another review.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = feedbackSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid feedback submission." },
        { status: 400 }
      );
    }

    const mediaUrl = (parsed.data.mediaUrl || "").trim();
    const type = detectMediaType(mediaUrl);
    const vertical = roleToVertical(parsed.data.role);

    const record: Omit<FeedbackSubmission, "id"> = {
      name: sanitizeText(parsed.data.name),
      role: parsed.data.role,
      roleDetail: sanitizeText(parsed.data.roleDetail || ""),
      vertical,
      rating: parsed.data.rating,
      type,
      quote: sanitizeText(parsed.data.quote),
      mediaUrl: mediaUrl || undefined,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) {
      return NextResponse.json({
        ok: true,
        demoMode: true,
        id: `preview-fb-${Date.now()}`,
        status: "pending",
        message:
          "Review validated in preview mode. Configure Firebase Admin SDK to persist submissions in Firestore (`feedback_submissions`).",
      });
    }

    const docRef = await db.collection("feedback_submissions").add(record);
    return NextResponse.json({
      ok: true,
      id: docRef.id,
      status: "pending",
      message: "Thank you! Your review has been submitted for verification and approval.",
    });
  } catch (err) {
    console.error("[Feedback POST Error]", err);
    return NextResponse.json({ error: "Unable to submit feedback right now." }, { status: 500 });
  }
}

/**
 * Admin GET: Retrieve all `feedback_submissions` for moderation in `/portal/admin`.
 */
export async function GET(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ submissions: [], demoMode: true });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const snap = await db
      .collection("feedback_submissions")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();
    const submissions: FeedbackSubmission[] = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<FeedbackSubmission, "id">),
    }));
    return NextResponse.json({ submissions, demoMode: false });
  } catch (err) {
    console.error("[Feedback GET Error]", err);
    return NextResponse.json({ error: "Failed to load feedback submissions." }, { status: 500 });
  }
}

/**
 * Admin PATCH: Approve or reject a feedback submission.
 * When approved, publishes it to `site_content/homepage.feedbackItems` and revalidates public pages.
 */
export async function PATCH(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json(
      { error: "Firebase Admin SDK is required to approve or reject submissions." },
      { status: 503 }
    );
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { id?: string; action?: "approve" | "reject" };
    if (!body.id || (body.action !== "approve" && body.action !== "reject")) {
      return NextResponse.json({ error: "Valid submission id and action required." }, { status: 400 });
    }

    const subRef = db.collection("feedback_submissions").doc(body.id);
    const snap = await subRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }

    const sub = snap.data() as Omit<FeedbackSubmission, "id">;
    const now = new Date().toISOString();
    const newStatus = body.action === "approve" ? "approved" : "rejected";

    await subRef.update({
      status: newStatus,
      reviewedAt: now,
      reviewedBy: decoded.uid,
    });

    let publishedItem: FeedbackItem | null = null;
    if (body.action === "approve") {
      const homepage = await getHomepageCMS();
      const existingItems = Array.isArray(homepage.feedbackItems) ? homepage.feedbackItems : [];
      const itemId = `fb-sub-${body.id}`;
      const roleLabel = sub.roleDetail ? `${sub.role} · ${sub.roleDetail}` : sub.role;
      publishedItem = {
        id: itemId,
        name: sub.name,
        role: roleLabel,
        vertical: sub.vertical,
        rating: sub.rating,
        type: sub.type,
        quote: sub.quote,
        mediaUrl: sub.mediaUrl || undefined,
        verified: true,
        createdAt: sub.createdAt || now,
        isVisible: true,
      };

      const filtered = existingItems.filter((item) => item.id !== itemId);
      await db
        .collection("site_content")
        .doc("homepage")
        .set(
          {
            feedbackItems: [publishedItem, ...filtered],
            updatedAt: now,
            updatedBy: decoded.uid,
          },
          { merge: true }
        );
    }

    revalidatePublicFeedbackPaths();
    return NextResponse.json({
      ok: true,
      status: newStatus,
      publishedItem,
      message:
        body.action === "approve"
          ? "Review approved and published live across Dubey IT Group."
          : "Review rejected and kept hidden from public pages.",
    });
  } catch (err) {
    console.error("[Feedback PATCH Error]", err);
    return NextResponse.json({ error: "Failed to update submission." }, { status: 500 });
  }
}

/**
 * Admin DELETE: Remove a submission record permanently.
 */
export async function DELETE(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Submission id is required." }, { status: 400 });
  }

  try {
    await db.collection("feedback_submissions").doc(id).delete();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Feedback DELETE Error]", err);
    return NextResponse.json({ error: "Failed to delete submission." }, { status: 500 });
  }
}
