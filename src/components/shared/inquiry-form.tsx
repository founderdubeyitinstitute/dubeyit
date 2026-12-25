"use client";

import React, { useState } from "react";
import { Loader2, Send, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { getStoredReferralCode } from "@/components/providers/referral-tracker";

interface InquiryFormProps {
  source: "institute" | "store" | "services" | "corporate";
  defaultSubject?: string;
  submitLabel?: string;
  showOrganization?: boolean;
  onSuccess?: () => void;
}

export function InquiryForm({
  source,
  defaultSubject = "",
  submitLabel = "Submit Request",
  showOrganization = false,
  onSuccess,
}: InquiryFormProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    organization: "",
    subject: defaultSubject,
    message: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          source,
          referralCode: getStoredReferralCode(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Please check your details",
          description: data.error || "Submission failed.",
          kind: "error",
        });
        return;
      }
      setDone(true);
      toast({
        title: "Request received!",
        description: "Vikas Dubey's team will reach out shortly via phone/WhatsApp.",
        kind: "success",
      });
      onSuccess?.();
    } catch {
      toast({
        title: "Network error",
        description: "Could not submit your inquiry right now.",
        kind: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-2">
        <CheckCircle2 className="h-9 w-9 text-emerald-600 mx-auto" />
        <h4 className="font-semibold text-emerald-950">Thank you! Your inquiry is logged.</h4>
        <p className="text-xs text-emerald-800">
          Expect a response on WhatsApp / email within business hours. Urgent? Call +91 9987823257.
        </p>
        <Button variant="outline" size="sm" onClick={() => setDone(false)} className="mt-2">
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${source}-name`}>Full Name *</Label>
          <Input
            id={`${source}-name`}
            required
            placeholder="Your full name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${source}-phone`}>Phone / WhatsApp *</Label>
          <Input
            id={`${source}-phone`}
            required
            placeholder="+91 9XXXXXXXXX"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${source}-email`}>Email Address *</Label>
          <Input
            id={`${source}-email`}
            type="email"
            required
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        {showOrganization ? (
          <div className="space-y-1.5">
            <Label htmlFor={`${source}-org`}>College / Company Name</Label>
            <Input
              id={`${source}-org`}
              placeholder="e.g., XYZ Institute of Technology"
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor={`${source}-subject`}>Subject *</Label>
            <Input
              id={`${source}-subject`}
              required
              placeholder="How can we help?"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
          </div>
        )}
      </div>

      {showOrganization ? (
        <div className="space-y-1.5">
          <Label htmlFor={`${source}-subject`}>Proposal Subject *</Label>
          <Input
            id={`${source}-subject`}
            required
            placeholder="e.g., 3-Day IoT Workshop / Turnkey Lab Setup"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
          />
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor={`${source}-message`}>Details *</Label>
        <Textarea
          id={`${source}-message`}
          required
          placeholder="Share batch timing, kit quantity, project scope, or preferred callback slot..."
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
        />
      </div>

      <Button type="submit" disabled={loading} className="w-full h-11">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {submitLabel}
      </Button>
    </form>
  );
}
