import { Link } from "react-router-dom";
import { CalendarCheck, CreditCard, BookOpen, Bell, Trophy, ChevronRight, AlertTriangle, MessageSquare, ClipboardCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PortalPage } from "@/components/portal/PortalPage";
import { StatCard } from "@/components/portal/StatCard";
import { ChildSwitcher } from "@/components/portal/ChildSwitcher";
import { useActiveStudent } from "@/hooks/useActiveStudent";
import { attendanceService, fromRecords } from "@/services/attendanceService";
import { useLiveAttendance, useLiveResults } from "@/hooks/useLiveSchool";
import { LinkChildCard } from "@/components/portal/LinkChildCard";
import { feeService, formatINR } from "@/services/feeService";
import { resultsService } from "@/services/resultsService";
import { getHomeworkByStudent } from "@/data/portal/homework";
import { notificationService } from "@/services/notificationService";
import { upcomingExams } from "@/data/portal/academics";
import { useAuthStore } from "@/lib/auth";
import { useAnnouncements } from "@/lib/announcementStore";
import { useLiveRepliesInbox } from "@/components/messages/LiveRepliesInbox";
import { useThreads } from "@/components/messages/MessageThreads";
import { Link } from "react-router-dom";

export default function ParentDashboard() {
  const user = useAuthStore((s) => s.user);
  const { student, isLive, isLoading } = useActiveStudent();
  const liveAtt = useLiveAttendance(student?.id, isLive);
  const liveRes = useLiveResults(student?.id, isLive);
  const announcements = useAnnouncements(user?.role);
  const inbox = useLiveRepliesInbox(isLive);
  if (isLive && isLoading) return <PortalPage title="Parent Dashboard"><p className="text-sm text-muted-foreground">Loading…</p></PortalPage>;
  if (!student)
    return (
      <PortalPage title="Parent Dashboard">
        <p className="mb-4 text-sm text-muted-foreground">No child is linked to this account yet. Enter the code the school gave you.</p>
        {isLive && <LinkChildCard />}
      </PortalPage>
    );

  const att = isLive ? fromRecords(liveAtt.data ?? []).summary : attendanceService.getSummary(student.id);
  const fees = feeService.getSummary(student.id);
  const latest = isLive ? liveRes.data?.at(-1) : resultsService.getLatest(student.id);
  const homework = getHomeworkByStudent(student.id);
  const pendingHw = homework.filter((h) => h.status === "pending" || h.status === "overdue").length;
  const notifications = notificationService.getForAudience("parent").slice(0, 4);
  const liveNotices = announcements.items.slice(0, 4);
  const latestSubjects = latest?.subjects ?? [];
  const pendingTasks = isLive
    ? [
        ...(att.percentage < 75 ? [{ id: "attendance", title: "Follow up on attendance", detail: `Attendance is ${att.percentage}%, below the 75% school follow-up threshold.`, to: "/parent/attendance", icon: AlertTriangle }] : []),
        ...(announcements.unreadCount > 0 ? [{ id: "notices", title: "Read school announcements", detail: `${announcements.unreadCount} unread announcement${announcements.unreadCount === 1 ? "" : "s"}.`, to: "/parent/communication", icon: Bell }] : []),
        ...(inbox.unreadCount > 0 ? [{ id: "replies", title: "Read the school's reply", detail: `${inbox.unreadCount} new message${inbox.unreadCount === 1 ? "" : "s"} in your inbox.`, to: "/parent/communication", icon: MessageSquare }] : []),
        ...(latest ? [{ id: "marks", title: "Review the latest exam marks", detail: `${latest.examName} · ${latest.percentage}% overall.`, to: "/parent/results", icon: ClipboardCheck }] : []),
      ]
    : [];

  return (
    <PortalPage
      title={`Hello, ${student.name.split(" ")[0]}'s parent`}
      description={`${student.academic.className} - ${student.academic.section} · ${student.academic.classTeacher}`}
      actions={<ChildSwitcher />}
    >
      {isLive && <LinkChildCard />}
      <div className="responsive-grid-4">
        {isLive ? <>
          <StatCard label="Attendance" value={`${att.percentage}%`} icon={CalendarCheck} tone="primary" />
          <StatCard label="Latest Result" value={latest ? `${latest.percentage}%` : "—"} icon={Trophy} tone="success" />
          <StatCard label="Unread Notices" value={announcements.unreadCount} icon={Bell} tone="warning" />
          <StatCard label="New Replies" value={inbox.unreadCount} icon={MessageSquare} tone="info" />
        </> : <>
        <StatCard label="Attendance" value={`${att.percentage}%`} icon={CalendarCheck} tone="primary" />
        <StatCard label="Pending Fees" value={formatINR(fees.pending + fees.overdue)} icon={CreditCard} tone="warning" />
        <StatCard label="Pending Homework" value={pendingHw} icon={BookOpen} tone="info" />
        <StatCard label="Latest Result" value={latest ? `${latest.percentage}%` : "—"} icon={Trophy} tone="success" />
        </>}
      </div>

      {isLive && <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><ClipboardCheck className="h-4 w-4" /> Parent to-do</CardTitle>
          <span className="text-xs text-muted-foreground">{pendingTasks.length} pending</span>
        </CardHeader>
        <CardContent className="space-y-2">
          {pendingTasks.length === 0 ? <p className="py-2 text-sm text-muted-foreground">No pending follow-ups right now.</p> : pendingTasks.map((task) => {
            const Icon = task.icon;
            return <Link key={task.id} to={task.to} className="flex items-start gap-3 rounded-md border p-3 transition-colors hover:bg-muted/50">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{task.title}</span><span className="mt-0.5 block text-xs text-muted-foreground">{task.detail}</span></span>
              <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>;
          })}
        </CardContent>
      </Card>}

      {isLive && <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2 text-base"><Trophy className="h-4 w-4" /> Latest exam marks</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link to="/parent/results">View all <ChevronRight className="h-4 w-4" /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {!latest && <p className="py-2 text-sm text-muted-foreground">Marks will appear here when the school publishes results.</p>}
            {latest && <>
              <p className="text-xs text-muted-foreground">{latest.examName} · {latest.percentage}% overall</p>
              {latestSubjects.map((subject) => <div key={subject.subject} className="flex items-center justify-between gap-3 border-b py-2 last:border-0">
                <span className="text-sm font-medium">{subject.subject}</span>
                <span className="text-sm tabular-nums">{subject.marks}/{subject.maxMarks} <span className="text-muted-foreground">· {subject.grade}</span></span>
              </div>)}
            </>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2 text-base"><Bell className="h-4 w-4" /> School announcements</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link to="/parent/communication">View all <ChevronRight className="h-4 w-4" /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {liveNotices.length === 0 && <p className="py-2 text-sm text-muted-foreground">No announcements yet.</p>}
            {liveNotices.map((notice) => <div key={notice.id} className="rounded-md border p-3">
              <p className="text-sm font-medium">{notice.title}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{notice.message}</p>
            </div>)}
          </CardContent>
        </Card>
      </div>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Upcoming Exams</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link to="/parent/results">View all <ChevronRight className="h-4 w-4" /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcomingExams.map((e) => (
              <div key={e.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">{e.subject}</p>
                  <p className="text-xs text-muted-foreground">{e.syllabus}</p>
                </div>
                <p className="text-xs text-muted-foreground">{new Date(e.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2 text-base"><Bell className="h-4 w-4" /> Recent Notifications</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link to="/parent/communication">View all <ChevronRight className="h-4 w-4" /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {notifications.map((n) => (
              <div key={n.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{n.title}</p>
                  {!n.read && <span className="h-2 w-2 rounded-full bg-primary" />}
                </div>
                <p className="text-xs text-muted-foreground line-clamp-1">{n.message}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><BookOpen className="h-4 w-4" /> Homework Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {homework.slice(0, 4).map((hw) => (
            <div key={hw.id} className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">{hw.title}</p>
                <p className="text-xs text-muted-foreground">{hw.subject} · Due {new Date(hw.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</p>
              </div>
              {hw.status === "overdue" && <AlertTriangle className="h-4 w-4 text-destructive" />}
            </div>
          ))}
        </CardContent>
      </Card>
    </PortalPage>
  );
}
