"use client";

import React, { useEffect, useState } from "react";
import { Download, Mail, Phone, FileDown, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DEMO_SYLLABUS_DOWNLOADS } from "@/data/demo-portal";
import { formatDateIN } from "@/lib/utils";
import type { SyllabusDownloadLead } from "@/types";

export function SyllabusDownloadsPanel() {
  const [leads, setLeads] = useState<SyllabusDownloadLead[]>(DEMO_SYLLABUS_DOWNLOADS);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetch("/api/syllabus-downloads", { credentials: "include" });
      const data = await res.json();
      if (Array.isArray(data.downloads)) setLeads(data.downloads);
    } catch {
      // keep existing
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileDown className="h-5 w-5 text-indigo-600" />
              <CardTitle>Auth-Gated Syllabus Download Leads ({leads.length})</CardTitle>
            </div>
            <CardDescription className="mt-1">
              Every authenticated syllabus PDF download is automatically logged to Firestore
              (`syllabus_downloads`).
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {leads.length === 0 ? (
          <p className="text-sm text-slate-500 py-6">No syllabus downloads logged yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 pr-4">User</th>
                <th className="py-2.5 pr-4">Contact</th>
                <th className="py-2.5 pr-4">Course Syllabus</th>
                <th className="py-2.5 pr-4">Downloaded At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900">{lead.name || "Registered User"}</p>
                    <p className="font-mono text-[10px] text-slate-400">{lead.uid}</p>
                  </td>
                  <td className="py-3 pr-4 space-y-0.5 text-slate-600">
                    <p className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3 text-indigo-500" /> {lead.email}
                    </p>
                    {lead.phone ? (
                      <p className="flex items-center gap-1">
                        <Phone className="h-3 w-3 text-emerald-500" /> {lead.phone}
                      </p>
                    ) : null}
                  </td>
                  <td className="py-3 pr-4">
                    <Badge variant="default">
                      <Download className="h-3 w-3" /> {lead.courseSlug}
                    </Badge>
                    {lead.courseTitle ? (
                      <p className="text-[11px] text-slate-500 mt-1">{lead.courseTitle}</p>
                    ) : null}
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-600">
                    {formatDateIN(lead.timestamp)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
