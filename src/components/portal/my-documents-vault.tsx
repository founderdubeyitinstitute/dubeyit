"use client";

import React from "react";
import { FolderLock, Download, FileText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateIN } from "@/lib/utils";
import type { UserVaultDocument } from "@/types";

const CATEGORY_LABELS: Record<UserVaultDocument["category"], string> = {
  admission_form: "Admission Form",
  onboarding_form: "Onboarding Form",
  receipt: "Fee Receipt",
  invoice: "Non-GST Invoice",
  syllabus: "Course Syllabus",
  welcome_pack: "Welcome Pack",
  agreement: "Agreement",
  scope_summary: "Scope Summary",
};

export function MyDocumentsVault({ documents }: { documents: UserVaultDocument[] }) {
  return (
    <Card id="my-documents">
      <CardHeader>
        <div className="flex items-center gap-2">
          <FolderLock className="h-5 w-5 text-indigo-600" />
          <CardTitle>My Documents Vault</CardTitle>
        </div>
        <CardDescription>
          Lifetime access to your verified admission/onboarding form, official receipts, syllabus &amp; confirmation pack PDFs. Strictly private to your account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
            No official documents generated yet. Once your confirming payment is verified by Admin,
            your PDFs will appear here permanently.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs hover:border-indigo-300 transition-colors"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{doc.title}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <Badge variant="default" className="text-[10px]">
                        {CATEGORY_LABELS[doc.category] || doc.category}
                      </Badge>
                      <span className="text-[10px] text-slate-500">
                        {formatDateIN(doc.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
                <a
                  href={doc.downloadUrl}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </a>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
