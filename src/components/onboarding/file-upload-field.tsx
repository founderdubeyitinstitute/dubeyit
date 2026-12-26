"use client";

import React, { useRef, useState } from "react";
import { Upload, CheckCircle2, Loader2, ExternalLink, X } from "lucide-react";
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

const MAX_PDF_BYTES = 650 * 1024; // 650 KB so base64 fits cleanly in Firestore doc (< 1 MB)
const MAX_DATA_URL_LENGTH = 920_000;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Invalid image file."));
    img.src = dataUrl;
  });
}

async function compressImageToDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string; fileName: string }> {
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawUrl);

  const renderPass = (maxWidth: number, quality: number): string => {
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return rawUrl;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", quality);
  };

  let compressed = renderPass(1200, 0.72);
  if (compressed.length > MAX_DATA_URL_LENGTH) {
    compressed = renderPass(900, 0.55);
  }
  if (compressed.length > MAX_DATA_URL_LENGTH) {
    compressed = renderPass(720, 0.45);
  }

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return {
    dataUrl: compressed,
    mimeType: "image/jpeg",
    fileName: `${baseName}.jpg`,
  };
}

export function FileUploadField({
  label,
  folder,
  fieldKey,
  value,
  onChange,
  required,
  accept = "image/*,application/pdf",
  helperText = "JPG/PNG/WebP (auto-compressed) or PDF ≤ 650 KB",
}: FileUploadFieldProps) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = file.type.startsWith("image/");

    if (!isPdf && !isImage) {
      toast({
        title: "Unsupported file format",
        description: "Please select a JPG, PNG, WebP image or a PDF under 650 KB.",
        kind: "error",
      });
      return;
    }

    if (isPdf && file.size > MAX_PDF_BYTES) {
      toast({
        title: "PDF too large",
        description: "PDFs must be under 650 KB (or upload a clear photo/screenshot instead).",
        kind: "error",
      });
      return;
    }

    setUploading(true);
    try {
      let dataUrl: string;
      let mimeType: string;
      let fileName: string;

      if (isImage) {
        const result = await compressImageToDataUrl(file);
        dataUrl = result.dataUrl;
        mimeType = result.mimeType;
        fileName = result.fileName;
      } else {
        dataUrl = await readFileAsDataUrl(file);
        mimeType = "application/pdf";
        fileName = file.name;
      }

      if (dataUrl.length > MAX_DATA_URL_LENGTH) {
        toast({
          title: "File still too large",
          description: "Please crop or choose a smaller image/PDF under 650 KB.",
          kind: "error",
        });
        return;
      }

      const res = await fetch("/api/portal/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          folder,
          fieldKey,
          fileName,
          mimeType,
          dataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        toast({
          title: "Upload failed",
          description: data.error || "Could not save file.",
          kind: "error",
        });
        return;
      }

      onChange(data.url);
      toast({ title: `${label} uploaded securely`, kind: "success" });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Could not process file.",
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
          {label}{" "}
          {required ? (
            <span className="text-rose-500">*</span>
          ) : (
            <span className="text-[10px] font-normal text-slate-400">(Optional)</span>
          )}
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
            Compressing &amp; uploading...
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
