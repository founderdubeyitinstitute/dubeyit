"use client";

import React, { useState } from "react";
import { Clock, MapPin, CheckCircle2, XCircle, Star, CalendarPlus } from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  DEMO_ATTENDANCE_LOGS,
  DEMO_EMPLOYEE_ATTENDANCE,
  DEMO_LEAVE_REQUESTS,
  DEMO_STUDENTS,
} from "@/data/demo-portal";

export default function EmployeeDashboardPage() {
  const { toast } = useToast();
  const [clockedIn, setClockedIn] = useState(false);
  const [clockInTime, setClockInTime] = useState<string | null>(null);
  const [empLogs, setEmpLogs] = useState(DEMO_EMPLOYEE_ATTENDANCE);
  const [markedStatus, setMarkedStatus] = useState<Record<string, "present" | "absent">>({
    "demo-student-1": "present",
    "demo-student-2": "present",
    "demo-student-3": "absent",
  });
  const [leave, setLeave] = useState({ fromDate: "", toDate: "", reason: "" });
  const [leaveList, setLeaveList] = useState(DEMO_LEAVE_REQUESTS);

  function handleClockToggle() {
    const nowStr = new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    if (!clockedIn) {
      setClockedIn(true);
      setClockInTime(`${nowStr} IST`);
      toast({
        title: "Clocked In",
        description: `Timestamped at ${nowStr} IST · Geo check captured.`,
        kind: "success",
      });
    } else {
      setClockedIn(false);
      setEmpLogs((prev) => [
        {
          id: `emp-att-${Date.now()}`,
          employeeUid: "demo-employee-1",
          employeeName: "Priya Sharma (Senior Trainer)",
          date: new Date().toISOString().slice(0, 10),
          clockInAt: clockInTime || nowStr,
          clockOutAt: `${nowStr} IST`,
          clockInGeo: "Patlipada, Thane West (verified)",
          totalMinutes: 480,
          status: "completed",
        },
        ...prev,
      ]);
      toast({ title: "Clocked Out", description: "Daily shift recorded.", kind: "success" });
    }
  }

  function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    setLeaveList((prev) => [
      {
        id: `lv-${Date.now()}`,
        employeeUid: "demo-employee-1",
        employeeName: "Priya Sharma (Senior Trainer)",
        fromDate: leave.fromDate,
        toDate: leave.toDate,
        reason: leave.reason,
        status: "pending",
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setLeave({ fromDate: "", toDate: "", reason: "" });
    toast({ title: "Leave request submitted for Admin approval", kind: "success" });
  }

  const ratedSessions = DEMO_ATTENDANCE_LOGS.filter((l) => l.topicSignOffSubmitted && l.lectureRating);

  return (
    <PortalShell
      role="employee"
      title="Faculty & Employee Workspace"
      subtitle="Daily attendance, student batch marking, feedback viewer & leave management"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Clock In / Out */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" />
              <CardTitle>Daily Geo/Timestamped Attendance</CardTitle>
            </div>
            <CardDescription>Patlipada Thane West Office / Hybrid Trainer Shift</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Current Status</p>
                <p className="text-base font-bold text-slate-900">
                  {clockedIn ? `Clocked In (${clockInTime})` : "Not Clocked In"}
                </p>
                <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 mt-1">
                  <MapPin className="h-3 w-3 text-emerald-600" /> Geo-stamp enabled on click
                </p>
              </div>
              <Button
                variant={clockedIn ? "destructive" : "emerald"}
                onClick={handleClockToggle}
              >
                {clockedIn ? "Clock Out" : "Clock In"}
              </Button>
            </div>

            <div className="space-y-2">
              {empLogs.slice(0, 3).map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-mono font-semibold text-slate-800">{rec.date}</p>
                    <p className="text-slate-500">
                      {rec.clockInAt} → {rec.clockOutAt || "Active"}
                    </p>
                  </div>
                  <Badge variant="emerald">Logged</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Step-1 Mark Student Attendance */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Mark Batch Attendance (Step 1 of 2)</CardTitle>
            <CardDescription>
              Batch: <strong>AI-WKND-JAN27</strong> · Marking a student <strong>Present</strong>{" "}
              automatically unlocks Topic Sign-Off &amp; Rating on their dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {DEMO_STUDENTS.map((student) => {
              const st = markedStatus[student.uid] || "present";
              return (
                <div
                  key={student.uid}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{student.name}</p>
                    <p className="text-xs text-slate-500">{student.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant={st === "present" ? "emerald" : "outline"}
                      onClick={() =>
                        setMarkedStatus((prev) => ({ ...prev, [student.uid]: "present" }))
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Present
                    </Button>
                    <Button
                      size="sm"
                      variant={st === "absent" ? "destructive" : "outline"}
                      onClick={() =>
                        setMarkedStatus((prev) => ({ ...prev, [student.uid]: "absent" }))
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" /> Absent
                    </Button>
                  </div>
                </div>
              );
            })}
            <Button
              className="w-full"
              onClick={() =>
                toast({
                  title: "Batch attendance saved!",
                  description: "Students marked Present can now tick covered topics & submit feedback.",
                  kind: "success",
                })
              }
            >
              Publish Today&apos;s Attendance &amp; Unlock Sign-Off
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Feedback Viewer + Leave Request */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Student Lecture Feedback Viewer</CardTitle>
            <CardDescription>Verified ratings submitted after your completed sessions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {ratedSessions.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">{item.sessionLabel}</p>
                  <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {item.lectureRating}/5
                  </div>
                </div>
                <p className="text-xs text-slate-700">&ldquo;{item.lectureFeedback}&rdquo;</p>
                <p className="text-[11px] text-slate-500">
                  Signed off by {item.studentName} · {item.coveredTopics.join(", ")}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CalendarPlus className="h-5 w-5 text-indigo-600" />
              <CardTitle>Leave Request</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={submitLeave} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label>From Date</Label>
                  <Input
                    type="date"
                    required
                    value={leave.fromDate}
                    onChange={(e) => setLeave({ ...leave, fromDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>To Date</Label>
                  <Input
                    type="date"
                    required
                    value={leave.toDate}
                    onChange={(e) => setLeave({ ...leave, toDate: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Reason &amp; Handover Note</Label>
                <Textarea
                  required
                  placeholder="Share date & batch coverage plan..."
                  value={leave.reason}
                  onChange={(e) => setLeave({ ...leave, reason: e.target.value })}
                  className="min-h-[70px]"
                />
              </div>
              <Button type="submit" className="w-full" size="sm">
                Submit Leave Request
              </Button>
            </form>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              {leaveList.map((req) => (
                <div key={req.id} className="rounded-lg border border-slate-200 p-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="font-mono font-semibold">
                      {req.fromDate} → {req.toDate}
                    </span>
                    <Badge variant={req.status === "approved" ? "emerald" : "amber"}>
                      {req.status}
                    </Badge>
                  </div>
                  <p className="text-slate-600 mt-1">{req.reason}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </PortalShell>
  );
}
