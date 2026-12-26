"use client";

import React, { useRef, useState } from "react";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { Upload, CheckCircle2, Loader2, ExternalLink, X } from "lucide-react";
import { getFirebaseClient } from "@/lib/firebase/client";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface FileUploadFieldProps {
  label: string;
  uid: string;
  folder: "kyc_docs" | "payment_proofs";
  fieldKey: string;
  value?: string;
  onChange: (url: string) => void;
  required?: boolean;
  accept?: string;
  helperText?: string;
}

export function FileUploadField({
  label,
  uid,
  folder,
  fieldKey,
  value,
  onChange,
  required,
  accept = "image/*,application/pdf",
  helperText = "JPG, PNG, or PDF (max 10 MB)",
}: FileUploadFieldProps) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  async function handleFile(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "File too large", description: "Max allowed size is 10 MB.", kind: "error" });
      return;
    }

    const { storage, configured } = getFirebaseClient();
    if (!configured || !storage) {
      toast({
        title: "Storage not configured",
        description: "Firebase Storage keys are missing in environment.",
        kind: "error",
      });
      return;
    }

    setUploading(true);
    setProgress(0);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${folder}/${uid}/${fieldKey}_${Date.now()}_${safeName}`;
    const storageRef = ref(storage, path);

    try {
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type || "application/octet-stream",
      });
      await new Promise<void>((resolve, reject) => {
        task.on(
          "state_changed",
          (snap) => {
            const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
            setProgress(pct);
          },
          reject,
          () => resolve()
        );
      });
      const url = await getDownloadURL(task.snapshot.ref);
      onChange(url);
      toast({ title: `${label} uploaded`, kind: "success" });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Could not upload file.",
        kind: "error",
      });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">
          {label} {required ? <span className="text-rose-500">*</span> : null}
        </span>
        {value ? (
          <div className="flex items-center gap-2 text-[11px]">
            <a
              href={value}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> View <ExternalLink className="h-2.5 w-2.5" />
            </a>
            <button
              type="button"
              onClick={() => onChange("")}
              className="text-slate-400 hover:text-rose-600"
              aria-label={`Remove ${label}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />

      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-2.5 text-xs font-medium transition-colors",
          value
            ? "border-emerald-300 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-50"
            : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-400 hover:bg-indigo-50/40"
        )}
      >
        {uploading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            Uploading... {progress}%
          </>
        ) : value ? (
          <>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Uploaded (Click to replace)
          </>
        ) : (
          <>
            <Upload className="h-4 w-4 text-slate-500" />
            Choose File · {helperText}
          </>
        )}
      </button>
    </div>
  );
}
