"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileBadge2,
  FileText,
  Globe,
  Layers,
  LayoutDashboard,
  Mail,
  MessageCircle,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PortalShell, type PortalNavItem } from "@/components/layouts/PortalShell";
import { GrinditUpLogo } from "@/components/brand/GrinditUpLogo";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ImageUploader } from "@/components/ui/image-uploader";
import {
  CourseCurriculumBuilder,
  createInitialCurriculumState,
  serializeCurriculumPayload,
  type CurriculumState,
} from "@/components/portals/CourseCurriculumBuilder";
import { Input, Select, Textarea } from "@/components/ui/input";
import { CollegeAutocompleteInput } from "@/components/ui/college-autocomplete";
import { PasswordInput } from "@/components/ui/password-input";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useTheme, type BrandLogoPresetId } from "@/components/ui/theme-provider";
import { getFontPresetById, getPresetById } from "@/lib/themes/presets";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { HomepageGalleryItem, LeadershipProfile, SessionUser } from "@/types";

interface AdminData {
  stats: {
    totalStudents: number;
    activeStudents: number;
    totalFaculty: number;
    totalStaff: number;
    totalMentors: number;
    totalCourses: number;
    activeInternships: number;
    upcomingWorkshops: number;
    totalEnrollments: number;
    totalRevenue: number;
    pendingApprovals: number;
    certificatesIssued: number;
    completionRate: number;
  };
  users: Array<{
    id: string;
    email: string;
    full_name: string;
    role: string;
    status: string;
    phone?: string | null;
    college_name?: string;
    skill_points?: number;
    institution_name?: string | null;
    id_card_url?: string | null;
    faculty_qualification?: string | null;
    faculty_specialization?: string | null;
    faculty_experience_years?: number | null;
  }>;
  courses: Array<{
    id: string;
    course_code: string;
    title: string;
    slug: string;
    duration: string;
    course_type: string;
    fee_amount: string;
    instructor_id?: string | null;
    instructor_name: string | null;
    sub_lecturers?: Array<{ id: string; full_name: string }>;
    mentor_id?: string | null;
    mentor_name?: string | null;
    status: string;
    is_published: boolean;
    batch_closed: boolean;
  }>;
  mentors: Array<{
    id: string;
    display_name: string;
    email: string;
    user_status?: string;
    qualification: string;
    specialization: string;
    availability_status: string;
    rating: string;
    locked_course_id?: string | null;
    locked_course_title?: string | null;
  }>;
  enrollments: Array<{
    id: string;
    student_name: string;
    student_email: string;
    course_title: string;
    status: string;
    progress_percent: string;
    preferred_mentor_name: string | null;
    assigned_mentor_name: string | null;
  }>;
  payments: Array<{
    id: string;
    receipt_number: string;
    student_name: string;
    course_title: string;
    amount: string;
    status: string;
    payment_method: string;
    mode: string;
    created_at: string;
  }>;
  certificates: Array<{
    id: string;
    certificate_code: string;
    recipient_name: string;
    program_title: string;
    issue_date: string;
    status: string;
    qr_verify_url: string;
  }>;
  internships: Array<{
    id: string;
    title: string;
    internship_type: string;
    duration: string;
    seats_filled: number;
    seats_total: number;
    status: string;
  }>;
  internshipApplications: Array<{
    id: string;
    internship_title: string;
    student_name: string;
    student_email: string;
    motivation: string;
    status: string;
  }>;
  workshops: Array<{
    id: string;
    title: string;
    speaker_name: string;
    workshop_date: string;
    duration_minutes?: number;
    mode: string;
    seat_limit: number;
    fee_amount?: string;
    whatsapp_group_link?: string | null;
    status: string;
  }>;
  workshopRegistrations?: Array<{
    id: string;
    workshop_id: string;
    participant_name: string;
    participant_email: string;
    participant_phone?: string | null;
    college_name?: string | null;
    attendance_status: string;
    certificate_issued: boolean;
    certificate_type?: string | null;
    certificate_code?: string | null;
    registered_at: string;
    workshop_title: string;
    workshop_status: string;
  }>;
  collegeWorkshops?: Array<{
    id: string;
    title: string;
    slug: string;
    workshop_date: string;
    days_count: number;
    days_label?: string | null;
    schedule_details?: string | null;
    members_going?: string | null;
    venue_college?: string | null;
    whatsapp_group_link?: string | null;
    is_published: boolean;
    status: string;
  }>;
  collegeWorkshopRegistrations?: Array<{
    id: string;
    workshop_id: string;
    student_name: string;
    student_email: string;
    college_name: string;
    branch: string;
    otp_verified: boolean;
    certificate_issued: boolean;
    certificate_type?: string | null;
    certificate_code?: string | null;
    registered_at: string;
    workshop_title: string;
    workshop_status: string;
    workshop_date: string;
  }>;
  cms: {
    brand?: { heroHeadline?: string; heroDescription?: string; announcementBanner?: string };
    leadership?: LeadershipProfile[];
    gallery?: HomepageGalleryItem[];
  };
  auditLogs: Array<{
    id: string;
    actor_name: string | null;
    actor_role: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    created_at: string;
  }>;
  cameraVerifications: Array<{
    id: string;
    student_name: string;
    course_title: string;
    exam_title: string;
    verification_method: string;
    interruption_count: number;
    flagged: boolean;
    flag_reason: string | null;
    review_status: string;
    snapshot_url: string | null;
  }>;
  collegePartnerships: Array<{
    id: string;
    college_name: string;
    city: string;
    state: string;
    contact_person: string;
    batch_name: string;
    course_title: string | null;
    student_count: number;
    status: string;
  }>;
  supportTickets: Array<{
    id: string;
    user_name: string;
    subject: string;
    priority: string;
    status: string;
    description: string;
  }>;
  emailLogs: Array<{
    id: string;
    recipient_email: string;
    subject: string;
    provider: string;
    status: string;
    error_message: string | null;
    created_at: string;
  }>;
  categories: Array<{ id: string; name: string }>;
  monthlySeries: Array<{ month: string; revenue: number; enrollments: number }>;
}

export function AdminPortalClient({ user }: { user: SessionUser }) {
  const { toast } = useToast();
  const {
    mode,
    activePresetId,
    fontId,
    fontScale,
    setStudioOpen,
    logoPreset,
    customLogoUrl,
    setLogoConfig,
    saveAppearanceToServer,
    savingAppearance,
  } = useTheme();
  const [selectedLogoPreset, setSelectedLogoPreset] = useState<BrandLogoPresetId>(logoPreset);
  const [customLogoInput, setCustomLogoInput] = useState(customLogoUrl);

  useEffect(() => {
    setSelectedLogoPreset(logoPreset);
  }, [logoPreset]);

  useEffect(() => {
    setCustomLogoInput(customLogoUrl);
  }, [customLogoUrl]);
  const [tab, setTab] = useState("overview");
  const [userRoleFilter, setUserRoleFilter] = useState<string>("all");
  const [userStatusFilter, setUserStatusFilter] = useState<string>("all");
  const [userSearch, setUserSearch] = useState<string>("");
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmSuspend, setConfirmSuspend] = useState<{
    id: string;
    name: string;
    nextStatus: "active" | "suspended";
  } | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<{
    id: string;
    name: string;
    email: string;
  } | null>(null);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState<{
    id: string;
    title: string;
    code: string;
  } | null>(null);
  const [confirmDeleteWorkshop, setConfirmDeleteWorkshop] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [confirmDeleteCollegeWorkshop, setConfirmDeleteCollegeWorkshop] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [idCardModal, setIdCardModal] = useState<{
    id: string;
    fullName: string;
    email: string;
    status: string;
    institutionName?: string | null;
    qualification?: string | null;
    specialization?: string | null;
    experienceYears?: number | null;
    idCardUrl: string;
  } | null>(null);

  // Forms state
  const [newUser, setNewUser] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "student",
    phone: "",
    collegeName: "",
  });
  const [newCourse, setNewCourse] = useState({
    courseCode: "",
    title: "",
    description: "",
    duration: "6 Weeks",
    courseType: "skill_program",
    feeAmount: "2999",
    instructorId: "",
    subLecturerIds: [] as string[],
    mentorId: "",
    whatsappGroupLink: "",
  });
  const [newCourseCurriculum, setNewCourseCurriculum] = useState<CurriculumState>(
    createInitialCurriculumState
  );
  const [editingCurriculum, setEditingCurriculum] = useState<{
    courseId: string;
    title: string;
    mentorId: string;
    loading: boolean;
    saving: boolean;
    state: CurriculumState;
  } | null>(null);
  const [newCollege, setNewCollege] = useState({
    collegeName: "",
    city: "",
    state: "",
    contactPerson: "",
    contactEmail: "",
    batchName: "",
    studentCount: "60",
    assignedCourseId: "",
  });
  const [newWorkshop, setNewWorkshop] = useState({
    title: "",
    speakerName: "",
    workshopDate: "",
    mode: "online",
    feeAmount: "0",
    whatsappGroupLink: "",
  });
  const [workshopCertType, setWorkshopCertType] = useState<
    Record<string, "participation" | "appreciation" | "completion">
  >({});
  const [workshopWhatsappDraft, setWorkshopWhatsappDraft] = useState<Record<string, string>>({});
  const [newCollegeWorkshop, setNewCollegeWorkshop] = useState({
    title: "",
    workshopDate: "",
    daysCount: "1",
    daysLabel: "",
    scheduleDetails: "",
    membersGoing: "",
    venueCollege: "",
    whatsappGroupLink: "",
    isPublished: true,
  });
  const [editingCollegeWorkshop, setEditingCollegeWorkshop] = useState<{
    id: string;
    title: string;
    workshopDate: string;
    daysCount: string;
    daysLabel: string;
    scheduleDetails: string;
    membersGoing: string;
    venueCollege: string;
    whatsappGroupLink: string;
  } | null>(null);
  const [collegeWorkshopCertType, setCollegeWorkshopCertType] = useState<
    Record<string, "participation" | "appreciation" | "completion">
  >({});
  const [newInternship, setNewInternship] = useState({
    title: "",
    description: "",
    category: "Software Engineering",
    internshipType: "short_term",
    duration: "6 Weeks",
    feeAmount: "0",
    seatsTotal: "30",
  });
  const [recForm, setRecForm] = useState({
    courseId: "",
    recommendedCourseId: "",
    relationshipType: "next",
    benefitSummary: "",
  });
  const [assignMentorState, setAssignMentorState] = useState<Record<string, string>>({});
  const [heroForm, setHeroForm] = useState({
    heroHeadline: "",
    heroDescription: "",
    announcementBanner: "",
  });
  const [leadersForm, setLeadersForm] = useState<LeadershipProfile[]>([]);
  const [galleryForm, setGalleryForm] = useState<HomepageGalleryItem[]>([]);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    if (!silent) setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load admin overview");
      setData(json);
      if (!silent) {
        setHeroForm({
          heroHeadline: json.cms?.brand?.heroHeadline || "",
          heroDescription: json.cms?.brand?.heroDescription || "",
          announcementBanner: json.cms?.brand?.announcementBanner || "",
        });
        setLeadersForm(json.cms?.leadership || []);
        setGalleryForm(json.cms?.gallery || []);
      }
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Error loading data");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const timer = setInterval(() => {
      loadData(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [loadData]);

  const runAction = async (
    url: string,
    method: string,
    payload: unknown,
    successTitle: string
  ) => {
    const res = await fetch(url, {
      method,
      headers: payload !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Action Failed", description: json.error });
      return false;
    }
    toast({ type: "success", title: successTitle, description: json.message });
    await loadData();
    return true;
  };

  const pendingUsersCount =
    data?.users.filter((u) => u.status === "pending_verification").length ?? 0;

  const navItems: PortalNavItem[] = [
    { id: "overview", label: "Analytics & KPIs", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "users", label: "User Management", icon: <Users className="h-4 w-4" />, badge: pendingUsersCount },
    { id: "courses", label: "Courses & Approvals", icon: <BookOpen className="h-4 w-4" />, badge: data?.stats.pendingApprovals },
    { id: "mentors", label: "Mentors & Mapping", icon: <Shield className="h-4 w-4" /> },
    { id: "programs", label: "Internships & Workshops", icon: <Briefcase className="h-4 w-4" /> },
    {
      id: "college-workshops",
      label: "College Workshops",
      icon: <Calendar className="h-4 w-4" />,
      badge: data?.collegeWorkshops?.filter((cw) => cw.is_published).length,
    },
    { id: "payments", label: "Payments & Reports", icon: <CreditCard className="h-4 w-4" /> },
    { id: "certificates", label: "Certificates & Camera", icon: <Award className="h-4 w-4" /> },
    { id: "cms", label: "Homepage, Logo & Leaders", icon: <Globe className="h-4 w-4" /> },
    { id: "operations", label: "Colleges, Emails & Audits", icon: <Building2 className="h-4 w-4" /> },
  ];

  const chartData = data?.monthlySeries || [];

  return (
    <PortalShell
      user={user}
      portalLabel="Admin Control Center"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      {loading && !data ? (
        <LoadingState label="Loading Admin Control Center..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : data ? (
        <div className="space-y-6">
          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-extrabold">Platform Overview</h2>
                    <Badge variant="success" className="text-[10px]">
                      ● Live Real-Time
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    Real-time PostgreSQL metrics auto-refreshing every 8s across all Grindit Up portals.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => loadData(false)}>
                    <RefreshCw className="h-4 w-4" /> Refresh
                  </Button>
                  <a href="/api/admin/reports?type=payments&format=csv">
                    <Button variant="outline" size="sm">
                      <Download className="h-4 w-4" /> Export CSV
                    </Button>
                  </a>
                  <a href="/api/admin/reports?type=payments&format=pdf">
                    <Button variant="primary" size="sm">
                      <FileText className="h-4 w-4" /> Export PDF
                    </Button>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: "Total Students", val: data.stats.totalStudents },
                  { label: "Active Students", val: data.stats.activeStudents },
                  { label: "Total Faculty", val: data.stats.totalFaculty },
                  { label: "Total Staff", val: data.stats.totalStaff },
                  { label: "Total Mentors", val: data.stats.totalMentors },
                  { label: "Total Courses", val: data.stats.totalCourses },
                  { label: "Active Internships", val: data.stats.activeInternships },
                  { label: "Upcoming Workshops", val: data.stats.upcomingWorkshops },
                  { label: "Total Enrollments", val: data.stats.totalEnrollments },
                  { label: "Total Revenue", val: formatCurrency(data.stats.totalRevenue) },
                  { label: "Pending Approvals", val: data.stats.pendingApprovals },
                  { label: "Certificates Issued", val: data.stats.certificatesIssued },
                  { label: "Completion Rate", val: `${data.stats.completionRate}%` },
                ].map((k) => (
                  <Card key={k.label} className="p-4">
                    <p className="text-xs text-slate-500">{k.label}</p>
                    <p className="text-2xl font-extrabold mt-1 text-slate-900 dark:text-white">
                      {k.val}
                    </p>
                  </Card>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Monthly Revenue Trend (INR)</CardTitle>
                  </CardHeader>
                  <CardContent className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="month" fontSize={12} />
                        <YAxis fontSize={12} />
                        <Tooltip />
                        <Bar dataKey="revenue" fill="#6d28d9" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Enrollment Velocity</CardTitle>
                  </CardHeader>
                  <CardContent className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="month" fontSize={12} />
                        <YAxis fontSize={12} />
                        <Tooltip />
                        <Bar dataKey="enrollments" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* USERS */}
          {tab === "users" && (
            <div className="space-y-6">
              {data.users.some((u) => u.status === "pending_verification") && (
                <Card className="p-6 space-y-4 border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <Badge variant="warning">Action Required</Badge>
                      <h3 className="font-bold text-lg mt-1">
                        Pending Faculty & Mentor Account Verification Requests
                      </h3>
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    {data.users
                      .filter((u) => u.status === "pending_verification")
                      .map((pu) => (
                        <div
                          key={pu.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 p-4"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm">{pu.full_name}</span>
                              <Badge variant="purple">{pu.role.toUpperCase()}</Badge>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">{pu.email}</p>
                            {pu.role === "faculty" && (
                              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                                {pu.institution_name ? `${pu.institution_name} • ` : ""}
                                {pu.faculty_qualification || "Faculty"}
                                {pu.faculty_specialization ? ` (${pu.faculty_specialization})` : ""}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {pu.id_card_url && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setIdCardModal({
                                    id: pu.id,
                                    fullName: pu.full_name,
                                    email: pu.email,
                                    status: pu.status,
                                    institutionName: pu.institution_name,
                                    qualification: pu.faculty_qualification,
                                    specialization: pu.faculty_specialization,
                                    experienceYears: pu.faculty_experience_years,
                                    idCardUrl: pu.id_card_url!,
                                  })
                                }
                              >
                                <FileBadge2 className="h-3.5 w-3.5" /> Open ID Card
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="cyan"
                              onClick={() =>
                                runAction(
                                  "/api/admin/users",
                                  "PATCH",
                                  { userId: pu.id, status: "active" },
                                  `${pu.full_name} Verified & Approved`
                                )
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Verify & Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                runAction(
                                  "/api/admin/users",
                                  "PATCH",
                                  { userId: pu.id, status: "suspended" },
                                  `${pu.full_name} Rejected`
                                )
                              }
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </Button>
                          </div>
                        </div>
                      ))}
                  </div>
                </Card>
              )}

              <Card className="p-6 space-y-4">
                <h3 className="font-bold text-lg">Add Student / Faculty / Mentor / Staff / Admin</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <Input
                    placeholder="Full Name"
                    value={newUser.fullName}
                    onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                  />
                  <Input
                    placeholder="Email"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  />
                  <PasswordInput
                    placeholder="Password (min 8 chars)"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  />
                  <Select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty (Teaches Courses, Internships & Workshops)</option>
                    <option value="mentor">Mentor (Observes Student Progress & Assignments)</option>
                    <option value="staff">Staff / Instructor</option>
                    <option value="admin">Admin</option>
                  </Select>
                  <Input
                    placeholder="Phone"
                    value={newUser.phone}
                    onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  />
                  <Button
                    onClick={async () => {
                      const ok = await runAction("/api/admin/users", "POST", newUser, "User Added");
                      if (ok)
                        setNewUser({
                          fullName: "",
                          email: "",
                          password: "",
                          role: "student",
                          phone: "",
                          collegeName: "",
                        });
                    }}
                  >
                    Create User
                  </Button>
                </div>
              </Card>

              <Card className="p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: "all", label: "All Users" },
                        { id: "student", label: "Student" },
                        { id: "faculty", label: "Faculty" },
                        { id: "mentor", label: "Mentor" },
                        { id: "staff", label: "Staff" },
                        { id: "admin", label: "Admin" },
                      ] as const
                    ).map((roleOpt) => {
                      const count =
                        roleOpt.id === "all"
                          ? data.users.length
                          : data.users.filter((u) => u.role === roleOpt.id).length;
                      const active = userRoleFilter === roleOpt.id;
                      return (
                        <button
                          key={roleOpt.id}
                          type="button"
                          onClick={() => setUserRoleFilter(roleOpt.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                            active
                              ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] shadow-sm"
                              : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]/60"
                          }`}
                        >
                          <span>{roleOpt.label}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              active
                                ? "bg-white/20 text-white"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <Input
                        placeholder="Search name, email, phone..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        className="pl-8 h-9 w-full sm:w-56 text-xs"
                      />
                    </div>
                    <Select
                      value={userStatusFilter}
                      onChange={(e) => setUserStatusFilter(e.target.value)}
                      className="h-9 w-full sm:w-44 text-xs"
                    >
                      <option value="all">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="pending_verification">Pending Verification</option>
                      <option value="suspended">Suspended</option>
                    </Select>
                  </div>
                </div>
              </Card>

              <Card className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="p-4">Name</th>
                      <th className="p-4">Email &amp; Details</th>
                      <th className="p-4">Role</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(() => {
                      const q = userSearch.trim().toLowerCase();
                      const filteredUsers = data.users.filter((u) => {
                        if (userRoleFilter !== "all" && u.role !== userRoleFilter) {
                          return false;
                        }
                        if (userStatusFilter !== "all" && u.status !== userStatusFilter) {
                          return false;
                        }
                        if (q) {
                          const hay = `${u.full_name} ${u.email} ${u.phone || ""} ${u.college_name || ""} ${u.institution_name || ""}`.toLowerCase();
                          if (!hay.includes(q)) return false;
                        }
                        return true;
                      });

                      if (filteredUsers.length === 0) {
                        return (
                          <tr>
                            <td colSpan={5} className="p-8 text-center text-xs text-slate-500">
                              No {userRoleFilter === "all" ? "" : `${userRoleFilter} `}users match the current filter.
                            </td>
                          </tr>
                        );
                      }

                      return filteredUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="p-4 font-semibold">{u.full_name}</td>
                        <td className="p-4 text-slate-500">
                          <div>{u.email}</div>
                          {(u.phone || u.college_name || u.institution_name) && (
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {[u.phone, u.college_name || u.institution_name]
                                .filter(Boolean)
                                .join(" • ")}
                            </div>
                          )}
                        </td>
                        <td className="p-4">
                          <Select
                            value={u.role}
                            onChange={(e) =>
                              runAction(
                                "/api/admin/users",
                                "PATCH",
                                { userId: u.id, role: e.target.value },
                                "Role Updated"
                              )
                            }
                            className="h-8 w-32 text-xs"
                          >
                            <option value="student">student</option>
                            <option value="faculty">faculty</option>
                            <option value="mentor">mentor</option>
                            <option value="staff">staff</option>
                            <option value="admin">admin</option>
                          </Select>
                        </td>
                        <td className="p-4">
                          <Badge
                            variant={
                              u.status === "active"
                                ? "success"
                                : u.status === "pending_verification"
                                ? "warning"
                                : "danger"
                            }
                          >
                            {u.status}
                          </Badge>
                        </td>
                        <td className="p-4 flex flex-wrap gap-2">
                          {u.id_card_url && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setIdCardModal({
                                  id: u.id,
                                  fullName: u.full_name,
                                  email: u.email,
                                  status: u.status,
                                  institutionName: u.institution_name,
                                  qualification: u.faculty_qualification,
                                  specialization: u.faculty_specialization,
                                  experienceYears: u.faculty_experience_years,
                                  idCardUrl: u.id_card_url!,
                                })
                              }
                            >
                              <FileBadge2 className="h-3.5 w-3.5" /> ID Card
                            </Button>
                          )}
                          {u.status === "pending_verification" && (
                            <Button
                              size="sm"
                              variant="cyan"
                              onClick={() =>
                                runAction(
                                  "/api/admin/users",
                                  "PATCH",
                                  { userId: u.id, status: "active" },
                                  "Account Approved"
                                )
                              }
                            >
                              Approve
                            </Button>
                          )}
                          {u.id !== user.id && (
                            <>
                              <Button
                                size="sm"
                                variant={u.status === "active" ? "danger" : "outline"}
                                onClick={() =>
                                  setConfirmSuspend({
                                    id: u.id,
                                    name: u.full_name,
                                    nextStatus: u.status === "active" ? "suspended" : "active",
                                  })
                                }
                              >
                                {u.status === "active" ? "Suspend" : "Activate"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                onClick={() =>
                                  setConfirmDeleteUser({
                                    id: u.id,
                                    name: u.full_name,
                                    email: u.email,
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </Button>
                            </>
                          )}
                        </td>
                      </tr>
                    ));
                    })()}
                  </tbody>
                </table>
              </Card>
            </div>
          )}

          {/* COURSES & APPROVALS */}
          {tab === "courses" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-lg">Create & Publish Course</h3>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setNewCourse({
                        courseCode: "",
                        title: "",
                        description: "",
                        duration: "",
                        courseType: "skill_program",
                        feeAmount: "",
                        instructorId: "",
                        subLecturerIds: [],
                        mentorId: "",
                        whatsappGroupLink: "",
                      })
                    }
                  >
                    Clear Form
                  </Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold">Course Code *</label>
                    <Input
                      placeholder="e.g. SKL-FS-101"
                      value={newCourse.courseCode}
                      onChange={(e) => setNewCourse({ ...newCourse, courseCode: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Course Title *</label>
                    <Input
                      placeholder="e.g. Full Stack Web Development"
                      value={newCourse.title}
                      onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Duration *</label>
                    <Input
                      placeholder="e.g. 6 Weeks"
                      value={newCourse.duration}
                      onChange={(e) => setNewCourse({ ...newCourse, duration: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Fee (INR) *</label>
                    <Input
                      placeholder="e.g. 2999"
                      type="number"
                      value={newCourse.feeAmount}
                      onChange={(e) => setNewCourse({ ...newCourse, feeAmount: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Course Type</label>
                    <Select
                      value={newCourse.courseType}
                      onChange={(e) => setNewCourse({ ...newCourse, courseType: e.target.value })}
                      className="mt-1"
                    >
                      <option value="skill_program">Skill Program</option>
                      <option value="certification">Certification</option>
                      <option value="bootcamp">Bootcamp</option>
                      <option value="diploma">Diploma</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Assign Faculty / Instructor</label>
                    <Select
                      value={newCourse.instructorId}
                      onChange={(e) => setNewCourse({ ...newCourse, instructorId: e.target.value })}
                      className="mt-1"
                    >
                      <option value="">Select Faculty / Instructor</option>
                      {data.users
                        .filter((u) => u.role === "faculty" || u.role === "staff")
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.full_name} ({s.role})
                          </option>
                        ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Assign Course Mentor (1 Mentor per Course)</label>
                    <Select
                      value={newCourse.mentorId}
                      onChange={(e) => setNewCourse({ ...newCourse, mentorId: e.target.value })}
                      className="mt-1"
                    >
                      <option value="">Choose Course Mentor (Optional)</option>
                      {data.mentors
                        .filter((m) => !m.user_status || m.user_status === "active")
                        .map((m) => {
                          const busy = Boolean(m.locked_course_id);
                          return (
                            <option key={m.id} value={m.id} disabled={busy}>
                              {m.display_name}
                              {busy
                                ? ` (Busy on ${m.locked_course_title})`
                                : ` (${m.specialization || m.availability_status})`}
                            </option>
                          );
                        })}
                    </Select>
                  </div>
                </div>
                {Number(newCourse.feeAmount || 0) > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">
                      Add Sub-Lecturers for Live Sessions (Optional — Paid Courses)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {data.users
                        .filter(
                          (u) =>
                            (u.role === "faculty" || u.role === "staff") &&
                            u.id !== newCourse.instructorId
                        )
                        .map((s) => {
                          const picked = newCourse.subLecturerIds.includes(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() =>
                                setNewCourse((p) => ({
                                  ...p,
                                  subLecturerIds: picked
                                    ? p.subLecturerIds.filter((id) => id !== s.id)
                                    : [...p.subLecturerIds, s.id],
                                }))
                              }
                              className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                                picked
                                  ? "bg-violet-600 text-white border-violet-600"
                                  : "border-slate-300 dark:border-slate-700 hover:border-violet-500"
                              }`}
                            >
                              {picked ? "✓ " : "+ "}
                              {s.full_name}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
                <div>
                  <label className="text-xs font-semibold">
                    Course WhatsApp Group Link (Optional — shown to students after enrolling)
                  </label>
                  <Input
                    placeholder="https://chat.whatsapp.com/..."
                    value={newCourse.whatsappGroupLink}
                    onChange={(e) =>
                      setNewCourse({ ...newCourse, whatsappGroupLink: e.target.value })
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Course Description * (min 10 characters)</label>
                  <Textarea
                    placeholder="Describe the curriculum, modules, and skills students will learn..."
                    value={newCourse.description}
                    onChange={(e) => setNewCourse({ ...newCourse, description: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <CourseCurriculumBuilder
                  value={newCourseCurriculum}
                  onChange={setNewCourseCurriculum}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={async () => {
                      const ok = await runAction(
                        "/api/admin/courses",
                        "POST",
                        {
                          ...newCourse,
                          feeAmount: Number(newCourse.feeAmount || 0),
                          instructorId: newCourse.instructorId || null,
                          subLecturerIds: newCourse.subLecturerIds,
                          mentorId: newCourse.mentorId || null,
                          skillsCovered: ["Industry Lab", "Verified Exam"],
                          learningOutcomes: ["Master core curriculum"],
                          ...serializeCurriculumPayload(newCourseCurriculum),
                        },
                        "Course Created"
                      );
                      if (ok) {
                        setNewCourse({
                          courseCode: "",
                          title: "",
                          description: "",
                          duration: "6 Weeks",
                          courseType: "skill_program",
                          feeAmount: "2999",
                          instructorId: "",
                          subLecturerIds: [],
                          mentorId: "",
                          whatsappGroupLink: "",
                        });
                        setNewCourseCurriculum(createInitialCurriculumState());
                      }
                    }}
                  >
                    Create & Publish Course
                  </Button>
                </div>
              </Card>

              <Card className="p-6 space-y-4">
                <h3 className="font-bold text-lg">Configure Smart Course Recommendations</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <Select
                    value={recForm.courseId}
                    onChange={(e) => setRecForm({ ...recForm, courseId: e.target.value })}
                  >
                    <option value="">After completing...</option>
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={recForm.recommendedCourseId}
                    onChange={(e) =>
                      setRecForm({ ...recForm, recommendedCourseId: e.target.value })
                    }
                  >
                    <option value="">Recommend next course...</option>
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </Select>
                  <Input
                    placeholder="Benefit summary"
                    value={recForm.benefitSummary}
                    onChange={(e) => setRecForm({ ...recForm, benefitSummary: e.target.value })}
                  />
                  <Button
                    variant="outline"
                    onClick={() =>
                      runAction(
                        "/api/admin/courses",
                        "PATCH",
                        { action: "add_recommendation", ...recForm },
                        "Recommendation Saved"
                      )
                    }
                  >
                    Link Recommendation
                  </Button>
                </div>
              </Card>

              <div className="space-y-3">
                {data.courses.map((c) => (
                  <Card key={c.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="cyan">{c.course_code}</Badge>
                        <Badge
                          variant={
                            c.status === "approved"
                              ? "success"
                              : c.status === "pending_approval"
                              ? "warning"
                              : "danger"
                          }
                        >
                          {c.status}
                        </Badge>
                        <Badge variant={c.is_published ? "purple" : "default"}>
                          {c.is_published ? "Published" : "Unpublished"}
                        </Badge>
                      </div>
                      <h4 className="font-bold text-base mt-1">{c.title}</h4>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5">
                        <span>
                          {c.duration} • {formatCurrency(c.fee_amount)} • Instructor:{" "}
                          {c.instructor_name ? (
                            <strong>{c.instructor_name}</strong>
                          ) : (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                Unassigned
                              </span>
                              <Select
                                aria-label={`Select Faculty for ${c.title}`}
                                value=""
                                onChange={(e) => {
                                  const fid = e.target.value;
                                  if (!fid) return;
                                  void runAction(
                                    "/api/admin/courses",
                                    "PATCH",
                                    {
                                      courseId: c.id,
                                      action: "update_settings",
                                      instructorId: fid,
                                    },
                                    "Faculty Assigned to Course"
                                  );
                                }}
                                className="h-7 w-44 text-[11px] inline-block"
                              >
                                <option value="">Select Faculty...</option>
                                {data.users
                                  .filter((u) => u.role === "faculty" || u.role === "staff")
                                  .map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.full_name} ({s.role})
                                    </option>
                                  ))}
                              </Select>
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          • Mentor:{" "}
                          <strong className={c.mentor_name ? "" : "text-amber-600 dark:text-amber-400"}>
                            {c.mentor_name || "Unassigned"}
                          </strong>
                          <Select
                            aria-label={`Change Mentor for ${c.title}`}
                            value={c.mentor_id || ""}
                            onChange={(e) => {
                              const mid = e.target.value;
                              void runAction(
                                "/api/admin/mentors",
                                "POST",
                                {
                                  action: "assign_course",
                                  courseId: c.id,
                                  mentorId: mid || null,
                                },
                                mid ? "Course Mentor Changed" : "Course Mentor Unassigned"
                              );
                            }}
                            className="h-7 w-48 text-[11px] inline-block"
                          >
                            <option value="">{c.mentor_id ? "Unassign Mentor (Release)" : "Select Mentor..."}</option>
                            {data.mentors
                              .filter((m) => !m.user_status || m.user_status === "active")
                              .map((m) => {
                                const busyElsewhere = Boolean(
                                  m.locked_course_id && m.locked_course_id !== c.id
                                );
                                return (
                                  <option key={m.id} value={m.id} disabled={busyElsewhere}>
                                    {m.display_name}
                                    {busyElsewhere ? ` (Busy: ${m.locked_course_title})` : ""}
                                  </option>
                                );
                              })}
                          </Select>
                        </span>
                        {Number(c.fee_amount) > 0 && (
                          <span className="inline-flex items-center gap-1.5">
                            • Sub-Lecturers:{" "}
                            <strong>
                              {(c.sub_lecturers || []).length > 0
                                ? c.sub_lecturers!.map((s) => s.full_name).join(", ")
                                : "None"}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {c.status === "pending_approval" && (
                        <>
                          <Button
                            size="sm"
                            variant="cyan"
                            onClick={() =>
                              runAction(
                                "/api/admin/courses",
                                "PATCH",
                                { courseId: c.id, action: "approve" },
                                "Course Approved & Published"
                              )
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              runAction(
                                "/api/admin/courses",
                                "PATCH",
                                { courseId: c.id, action: "reject" },
                                "Course Rejected"
                              )
                            }
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          setEditingCurriculum({
                            courseId: c.id,
                            title: c.title,
                            mentorId: c.mentor_id || "",
                            loading: true,
                            saving: false,
                            state: createInitialCurriculumState(),
                          });
                          try {
                            const res = await fetch(`/api/admin/curriculum?courseId=${c.id}`);
                            const json = await res.json();
                            if (!res.ok) {
                              toast({
                                title: "Failed to load modules",
                                description: json.error,
                                type: "error",
                              });
                              setEditingCurriculum(null);
                              return;
                            }
                            const cur = json.curriculum;
                            setEditingCurriculum({
                              courseId: c.id,
                              title: c.title,
                              mentorId: json.mentorId ?? c.mentor_id ?? "",
                              loading: false,
                              saving: false,
                              state: {
                                moduleCount: cur.moduleCount || cur.modules?.length || 0,
                                modules: (cur.modules || []).map(
                                  (m: {
                                    id?: string;
                                    weekNumber?: number;
                                    title: string;
                                    description?: string;
                                    durationMinutes?: number;
                                    submodules?: Array<{
                                      id?: string;
                                      title: string;
                                      lessonType?: "reading" | "video" | "file";
                                      textContent?: string;
                                      videoUrl?: string;
                                      fileUrl?: string;
                                      durationMinutes?: number;
                                    }>;
                                    quiz?: {
                                      id?: string;
                                      title?: string;
                                      description?: string;
                                      passPercentage?: number;
                                      durationMinutes?: number;
                                      questions?: Array<{
                                        id?: string;
                                        questionText: string;
                                        options: [string, string, string, string];
                                        correctOptionIndex: number;
                                        explanation?: string;
                                        difficulty?: "easy" | "medium" | "hard";
                                      }>;
                                    } | null;
                                    assignment?: {
                                      id?: string;
                                      title: string;
                                      description: string;
                                      attachmentUrl?: string;
                                      maxScore?: number;
                                    } | null;
                                  }) => ({
                                    id: m.id,
                                    weekNumber: m.weekNumber,
                                    title: m.title,
                                    description: m.description || "",
                                    durationMinutes: m.durationMinutes || 45,
                                    submodules: (m.submodules || []).map((s) => ({
                                      id: s.id,
                                      title: s.title,
                                      lessonType: s.lessonType || "reading",
                                      textContent: s.textContent || "",
                                      videoUrl: s.videoUrl || "",
                                      fileUrl: s.fileUrl || "",
                                      durationMinutes: s.durationMinutes || 15,
                                    })),
                                    quiz: {
                                      id: m.quiz?.id,
                                      title: m.quiz?.title || `${m.title} Quiz (10 Questions)`,
                                      description: m.quiz?.description || "",
                                      passPercentage: m.quiz?.passPercentage || 75,
                                      durationMinutes: m.quiz?.durationMinutes || 20,
                                      questions: (m.quiz?.questions || []).map((q) => ({
                                        id: q.id,
                                        questionText: q.questionText,
                                        options: q.options,
                                        correctOptionIndex: q.correctOptionIndex,
                                        explanation: q.explanation || "",
                                        difficulty: q.difficulty || "medium",
                                      })),
                                    },
                                    assignmentEnabled: Boolean(m.assignment),
                                    assignment: m.assignment
                                      ? {
                                          id: m.assignment.id,
                                          title: m.assignment.title,
                                          description: m.assignment.description,
                                          attachmentUrl: m.assignment.attachmentUrl || "",
                                          maxScore: m.assignment.maxScore || 100,
                                        }
                                      : {
                                          title: `${m.title} Practice Assignment`,
                                          description: `Submit your deliverable for ${m.title}.`,
                                          attachmentUrl: "",
                                          maxScore: 100,
                                        },
                                  })
                                ),
                                finalAssessmentEnabled: Boolean(cur.finalAssessment) || !cur.finalAssignment,
                                finalAssessment: cur.finalAssessment
                                  ? {
                                      id: cur.finalAssessment.id,
                                      title: cur.finalAssessment.title,
                                      description: cur.finalAssessment.description || "",
                                      passPercentage: cur.finalAssessment.passPercentage || 75,
                                      durationMinutes: cur.finalAssessment.durationMinutes || 45,
                                      presetMode: "mixed" as const,
                                      questions: (cur.finalAssessment.questions || []).map(
                                        (q: {
                                          id?: string;
                                          questionType?: "quiz" | "text" | "programming";
                                          questionText: string;
                                          options?: string[];
                                          correctOptionIndex?: number;
                                          programmingLanguage?: string;
                                          starterCode?: string;
                                          expectedKeywords?: string[];
                                          referenceAnswer?: string;
                                          explanation?: string;
                                          difficulty?: "easy" | "medium" | "hard";
                                        }) => ({
                                          id: q.id,
                                          questionType: q.questionType || "quiz",
                                          questionText: q.questionText,
                                          options: (q.options?.length === 4
                                            ? q.options
                                            : ["", "", "", ""]) as [
                                            string,
                                            string,
                                            string,
                                            string,
                                          ],
                                          correctOptionIndex: q.correctOptionIndex ?? 0,
                                          programmingLanguage:
                                            q.programmingLanguage || "javascript",
                                          starterCode: q.starterCode || "",
                                          expectedKeywords: q.expectedKeywords || [],
                                          referenceAnswer: q.referenceAnswer || "",
                                          explanation: q.explanation || "",
                                          difficulty: q.difficulty || "medium",
                                        })
                                      ),
                                    }
                                  : createInitialCurriculumState().finalAssessment,
                                finalAssignmentEnabled: Boolean(cur.finalAssignment) && !cur.finalAssessment,
                                finalAssignment: cur.finalAssignment
                                  ? {
                                      id: cur.finalAssignment.id,
                                      title: cur.finalAssignment.title,
                                      description: cur.finalAssignment.description,
                                      attachmentUrl: cur.finalAssignment.attachmentUrl || "",
                                      maxScore: cur.finalAssignment.maxScore || 100,
                                    }
                                  : createInitialCurriculumState().finalAssignment,
                              },
                            });
                          } catch {
                            toast({ title: "Network error", type: "error" });
                            setEditingCurriculum(null);
                          }
                        }}
                      >
                        <Layers className="h-3.5 w-3.5" /> Modules &amp; Content
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          runAction(
                            "/api/admin/courses",
                            "PATCH",
                            {
                              courseId: c.id,
                              action: c.is_published ? "unpublish" : "publish",
                            },
                            c.is_published ? "Unpublished" : "Published"
                          )
                        }
                      >
                        {c.is_published ? "Unpublish" : "Publish"}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          runAction(
                            "/api/admin/courses",
                            "PATCH",
                            { courseId: c.id, action: "close_batch" },
                            "Batch Closed & Report Sent to Mentor"
                          )
                        }
                      >
                        Close Batch & Email Mentor Report
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        onClick={() =>
                          setConfirmDeleteCourse({
                            id: c.id,
                            title: c.title,
                            code: c.course_code,
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* MENTORS */}
          {tab === "mentors" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <h3 className="font-bold text-lg">Assign Students to Mentors (Triggers Gmail Notification)</h3>
                {data.enrollments.map((enr) => (
                  <div
                    key={enr.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
                  >
                    <div>
                      <p className="font-bold text-sm">{enr.student_name} ({enr.student_email})</p>
                      <p className="text-xs text-slate-500">
                        {enr.course_title} • Preferred: {enr.preferred_mentor_name || "None"} • Assigned:{" "}
                        <strong>{enr.assigned_mentor_name || "Unassigned"}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        value={assignMentorState[enr.id] || ""}
                        onChange={(e) =>
                          setAssignMentorState({ ...assignMentorState, [enr.id]: e.target.value })
                        }
                        className="h-9 w-48 text-xs"
                      >
                        <option value="">Choose Mentor</option>
                        {data.mentors.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.display_name} ({m.availability_status})
                          </option>
                        ))}
                      </Select>
                      <Button
                        size="sm"
                        onClick={() => {
                          const mid = assignMentorState[enr.id];
                          if (!mid) return;
                          runAction(
                            "/api/admin/mentors",
                            "POST",
                            { action: "assign_student", enrollmentId: enr.id, mentorId: mid },
                            "Mentor Assigned"
                          );
                        }}
                      >
                        Assign & Notify
                      </Button>
                    </div>
                  </div>
                ))}
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {data.mentors.map((m) => (
                  <Card key={m.id} className="p-5 space-y-3">
                    <h4 className="font-bold">{m.display_name}</h4>
                    <p className="text-xs text-slate-500">{m.qualification} • {m.specialization}</p>
                    <Select
                      value={m.availability_status}
                      onChange={(e) =>
                        runAction(
                          "/api/admin/mentors",
                          "POST",
                          {
                            action: "set_availability",
                            mentorId: m.id,
                            availabilityStatus: e.target.value,
                          },
                          "Availability Updated"
                        )
                      }
                      className="h-9 text-xs"
                    >
                      <option value="available">Available</option>
                      <option value="limited">Limited</option>
                      <option value="unavailable">Unavailable</option>
                    </Select>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* INTERNSHIPS & WORKSHOPS */}
          {tab === "programs" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6 space-y-3">
                  <h3 className="font-bold text-lg">Create Internship Program</h3>
                  <Input
                    placeholder="Internship Title"
                    value={newInternship.title}
                    onChange={(e) => setNewInternship({ ...newInternship, title: e.target.value })}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      value={newInternship.internshipType}
                      onChange={(e) =>
                        setNewInternship({ ...newInternship, internshipType: e.target.value })
                      }
                    >
                      <option value="short_term">Short-Term</option>
                      <option value="long_term">Long-Term</option>
                      <option value="online">Online</option>
                      <option value="project_based">Project-Based</option>
                    </Select>
                    <Input
                      placeholder="Duration"
                      value={newInternship.duration}
                      onChange={(e) => setNewInternship({ ...newInternship, duration: e.target.value })}
                    />
                  </div>
                  <Textarea
                    placeholder="Internship description..."
                    value={newInternship.description}
                    onChange={(e) => setNewInternship({ ...newInternship, description: e.target.value })}
                  />
                  <Button
                    onClick={() =>
                      runAction(
                        "/api/admin/internships",
                        "POST",
                        newInternship,
                        "Internship Created"
                      )
                    }
                  >
                    Create Internship
                  </Button>
                </Card>

                <Card className="p-6 space-y-3">
                  <h3 className="font-bold text-lg">Schedule Workshop</h3>
                  <Input
                    placeholder="Workshop Title"
                    value={newWorkshop.title}
                    onChange={(e) => setNewWorkshop({ ...newWorkshop, title: e.target.value })}
                  />
                  <Input
                    placeholder="Speaker Name"
                    value={newWorkshop.speakerName}
                    onChange={(e) => setNewWorkshop({ ...newWorkshop, speakerName: e.target.value })}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="datetime-local"
                      value={newWorkshop.workshopDate}
                      onChange={(e) => setNewWorkshop({ ...newWorkshop, workshopDate: e.target.value })}
                    />
                    <Select
                      value={newWorkshop.mode}
                      onChange={(e) => setNewWorkshop({ ...newWorkshop, mode: e.target.value })}
                    >
                      <option value="online">Online</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="offline">Offline</option>
                    </Select>
                  </div>
                  <Input
                    placeholder="WhatsApp Group Link (https://chat.whatsapp.com/...)"
                    value={newWorkshop.whatsappGroupLink}
                    onChange={(e) =>
                      setNewWorkshop({ ...newWorkshop, whatsappGroupLink: e.target.value })
                    }
                  />
                  <Button
                    onClick={() =>
                      runAction(
                        "/api/admin/workshops",
                        "POST",
                        newWorkshop,
                        "Workshop Scheduled"
                      )
                    }
                  >
                    Schedule Workshop
                  </Button>
                </Card>
              </div>

              {/* Existing Workshops, WhatsApp Links & Certificate Approval */}
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-lg">
                      Existing Workshops, WhatsApp Links &amp; Certificate Approvals
                    </h3>
                    <p className="text-xs text-slate-500">
                      Manage scheduled workshops, delete workshops, update WhatsApp group links,
                      or approve &amp; email Participation/Appreciation certificates.
                    </p>
                  </div>
                  <Badge variant="purple">{data.workshops.length} Workshop(s)</Badge>
                </div>

                {data.workshops.length === 0 ? (
                  <EmptyState
                    title="No workshops scheduled"
                    description="Schedule a workshop above to start accepting direct student registrations."
                  />
                ) : (
                  <div className="space-y-4">
                    {data.workshops.map((w) => {
                      const regs = (data.workshopRegistrations || []).filter(
                        (r) => r.workshop_id === w.id
                      );
                      const pendingCount = regs.filter((r) => !r.certificate_issued).length;
                      const chosenType = workshopCertType[w.id] || "participation";
                      const waVal =
                        workshopWhatsappDraft[w.id] ?? w.whatsapp_group_link ?? "";

                      return (
                        <div
                          key={w.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant={w.status === "completed" ? "success" : "cyan"}>
                                  {w.status.toUpperCase()}
                                </Badge>
                                <Badge>{w.mode.toUpperCase()}</Badge>
                                <span className="text-xs text-slate-500">
                                  {formatDate(w.workshop_date)} &bull; {regs.length}/{w.seat_limit} seats &bull;{" "}
                                  {formatCurrency(w.fee_amount || 0)}
                                </span>
                              </div>
                              <h4 className="font-bold text-base mt-1">{w.title}</h4>
                              <p className="text-xs text-slate-500">
                                Speaker: {w.speaker_name} &bull; {w.duration_minutes || 120} mins
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <Select
                                value={w.status}
                                onChange={(e) =>
                                  runAction(
                                    "/api/admin/workshops",
                                    "PATCH",
                                    { workshopId: w.id, status: e.target.value },
                                    "Workshop Status Updated"
                                  )
                                }
                                className="h-9 text-xs w-32"
                              >
                                <option value="upcoming">Upcoming</option>
                                <option value="live">Live</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                              </Select>
                              <Select
                                value={chosenType}
                                onChange={(e) =>
                                  setWorkshopCertType({
                                    ...workshopCertType,
                                    [w.id]: e.target.value as
                                      | "participation"
                                      | "appreciation"
                                      | "completion",
                                  })
                                }
                                className="h-9 text-xs w-44"
                              >
                                <option value="participation">Participation Certificate</option>
                                <option value="appreciation">Appreciation Certificate</option>
                                <option value="completion">Completion Certificate</option>
                              </Select>
                              <Button
                                size="sm"
                                variant="cyan"
                                disabled={pendingCount === 0}
                                onClick={() =>
                                  runAction(
                                    "/api/admin/workshops",
                                    "PATCH",
                                    {
                                      action: "approve_all_certificates",
                                      workshopId: w.id,
                                      certificateType: chosenType,
                                    },
                                    "Workshop Certificates Issued & Emailed"
                                  )
                                }
                              >
                                <Award className="h-3.5 w-3.5" />
                                Approve All &amp; Email ({pendingCount})
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                onClick={() =>
                                  setConfirmDeleteWorkshop({ id: w.id, title: w.title })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </Button>
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2">
                            <Input
                              placeholder="Workshop WhatsApp Group Link (https://chat.whatsapp.com/...)"
                              value={waVal}
                              onChange={(e) =>
                                setWorkshopWhatsappDraft({
                                  ...workshopWhatsappDraft,
                                  [w.id]: e.target.value,
                                })
                              }
                            />
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                runAction(
                                  "/api/admin/workshops",
                                  "PATCH",
                                  {
                                    action: "update_whatsapp",
                                    workshopId: w.id,
                                    whatsappGroupLink: waVal,
                                  },
                                  "WhatsApp Group Link Saved"
                                )
                              }
                            >
                              <MessageCircle className="h-3.5 w-3.5" /> Save WhatsApp Link
                            </Button>
                          </div>

                          {regs.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                              {regs.map((r) => (
                                <div
                                  key={r.id}
                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-900/50 px-3 py-2 text-xs"
                                >
                                  <div>
                                    <p className="font-bold">
                                      {r.participant_name}{" "}
                                      <span className="font-mono font-normal text-slate-500">
                                        ({r.participant_email})
                                      </span>
                                    </p>
                                    {(r.college_name || r.participant_phone) && (
                                      <p className="text-[11px] text-slate-500">
                                        {r.college_name || ""}
                                        {r.college_name && r.participant_phone ? " • " : ""}
                                        {r.participant_phone || ""}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    {r.certificate_issued ? (
                                      <Badge variant="success">
                                        Issued: {r.certificate_code} (
                                        {(r.certificate_type || "participation").toUpperCase()})
                                      </Badge>
                                    ) : (
                                      <Button
                                        size="sm"
                                        variant="primary"
                                        onClick={() =>
                                          runAction(
                                            "/api/admin/workshops",
                                            "PATCH",
                                            {
                                              action: "approve_certificate",
                                              registrationId: r.id,
                                              certificateType: chosenType,
                                            },
                                            `Certificate Sent to ${r.participant_email}`
                                          )
                                        }
                                      >
                                        Approve &amp; Send Mail
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Internship Applications</h3>
                {data.internshipApplications.length === 0 ? (
                  <EmptyState
                    title="No internship applications yet"
                    description="Student internship applications will appear here for approval."
                  />
                ) : (
                  data.internshipApplications.map((app) => (
                    <div
                      key={app.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
                    >
                      <div>
                        <p className="font-bold text-sm">
                          {app.student_name} → {app.internship_title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{app.motivation}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={app.status === "approved" ? "success" : "warning"}>
                          {app.status}
                        </Badge>
                        {app.status === "applied" && (
                          <>
                            <Button
                              size="sm"
                              variant="cyan"
                              onClick={() =>
                                runAction(
                                  "/api/admin/internships",
                                  "PATCH",
                                  { applicationId: app.id, status: "approved" },
                                  "Application Approved"
                                )
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                runAction(
                                  "/api/admin/internships",
                                  "PATCH",
                                  { applicationId: app.id, status: "rejected" },
                                  "Application Rejected"
                                )
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}

          {/* COLLEGE WORKSHOPS */}
          {tab === "college-workshops" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-lg">Schedule &amp; Publish College Workshop</h3>
                    <p className="text-xs text-slate-500">
                      Set the workshop title, date, number of days, schedule, members going, and
                      WhatsApp group link. Only published workshops display under the public College
                      Workshop option.
                    </p>
                  </div>
                  <Badge variant="cyan">
                    {(data.collegeWorkshops || []).filter((cw) => cw.is_published).length} Published
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold">Title of Workshop *</label>
                    <Input
                      placeholder="e.g. Full-Stack AI Campus Bootcamp"
                      value={newCollegeWorkshop.title}
                      onChange={(e) =>
                        setNewCollegeWorkshop({ ...newCollegeWorkshop, title: e.target.value })
                      }
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Workshop Date *</label>
                    <Input
                      type="date"
                      value={newCollegeWorkshop.workshopDate}
                      onChange={(e) =>
                        setNewCollegeWorkshop({
                          ...newCollegeWorkshop,
                          workshopDate: e.target.value,
                        })
                      }
                      className="mt-1"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-semibold">Days of Workshop *</label>
                      <Input
                        type="number"
                        min={1}
                        placeholder="1 or 2"
                        value={newCollegeWorkshop.daysCount}
                        onChange={(e) =>
                          setNewCollegeWorkshop({
                            ...newCollegeWorkshop,
                            daysCount: e.target.value,
                          })
                        }
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">Days Label (Optional)</label>
                      <Input
                        placeholder="e.g. 2 Days"
                        value={newCollegeWorkshop.daysLabel}
                        onChange={(e) =>
                          setNewCollegeWorkshop({
                            ...newCollegeWorkshop,
                            daysLabel: e.target.value,
                          })
                        }
                        className="mt-1"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold">Members Who Are Going</label>
                    <Input
                      placeholder="e.g. Dr. Ananya Rao, Karthik (AI Lead), Madhu"
                      value={newCollegeWorkshop.membersGoing}
                      onChange={(e) =>
                        setNewCollegeWorkshop({
                          ...newCollegeWorkshop,
                          membersGoing: e.target.value,
                        })
                      }
                      className="mt-1"
                    />
                    {data.users.some((u) => u.role === "faculty" || u.role === "mentor") && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {data.users
                          .filter((u) => u.role === "faculty" || u.role === "mentor")
                          .slice(0, 8)
                          .map((member) => (
                            <button
                              key={`cw-member-${member.id}`}
                              type="button"
                              onClick={() => {
                                const current = newCollegeWorkshop.membersGoing.trim();
                                const entry = `${member.full_name} (${member.role})`;
                                if (current.includes(member.full_name)) return;
                                setNewCollegeWorkshop({
                                  ...newCollegeWorkshop,
                                  membersGoing: current ? `${current}, ${entry}` : entry,
                                });
                              }}
                              className="rounded-full border border-slate-200 dark:border-slate-700 px-2.5 py-0.5 text-[11px] font-medium hover:border-violet-500 hover:text-violet-600 cursor-pointer"
                            >
                              + {member.full_name}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-semibold">
                        College Name
                      </label>
                      <CollegeAutocompleteInput
                        placeholder="Type college name to fetch local colleges..."
                        value={newCollegeWorkshop.venueCollege}
                        onChange={(val) =>
                          setNewCollegeWorkshop({
                            ...newCollegeWorkshop,
                            venueCollege: val,
                          })
                        }
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">
                        WhatsApp Group Link (Shown after registration)
                      </label>
                      <Input
                        placeholder="https://chat.whatsapp.com/..."
                        value={newCollegeWorkshop.whatsappGroupLink}
                        onChange={(e) =>
                          setNewCollegeWorkshop({
                            ...newCollegeWorkshop,
                            whatsappGroupLink: e.target.value,
                          })
                        }
                        className="mt-1"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold">College Workshop Schedule</label>
                  <Textarea
                    rows={3}
                    placeholder="Day 1 (10:00 AM - 4:00 PM): Intro & Hands-on Build&#10;Day 2 (10:00 AM - 3:00 PM): Project Deployment & Assessment"
                    value={newCollegeWorkshop.scheduleDetails}
                    onChange={(e) =>
                      setNewCollegeWorkshop({
                        ...newCollegeWorkshop,
                        scheduleDetails: e.target.value,
                      })
                    }
                    className="mt-1"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newCollegeWorkshop.isPublished}
                      onChange={(e) =>
                        setNewCollegeWorkshop({
                          ...newCollegeWorkshop,
                          isPublished: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-violet-600"
                    />
                    Publish workshop immediately on public College Workshop page
                  </label>

                  <Button
                    onClick={async () => {
                      const ok = await runAction(
                        "/api/admin/college-workshops",
                        "POST",
                        {
                          ...newCollegeWorkshop,
                          daysCount: Number(newCollegeWorkshop.daysCount || 1),
                        },
                        "College Workshop Scheduled"
                      );
                      if (ok) {
                        setNewCollegeWorkshop({
                          title: "",
                          workshopDate: "",
                          daysCount: "1",
                          daysLabel: "",
                          scheduleDetails: "",
                          membersGoing: "",
                          venueCollege: "",
                          whatsappGroupLink: "",
                          isPublished: true,
                        });
                      }
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Schedule College Workshop
                  </Button>
                </div>
              </Card>

              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-lg">
                      College Workshop Schedule &amp; Student Registrations
                    </h3>
                    <p className="text-xs text-slate-500">
                      Publish/unpublish workshops, edit schedules &amp; members going, review verified
                      students, and email completion certificates.
                    </p>
                  </div>
                  <Badge variant="purple">
                    {(data.collegeWorkshops || []).length} Workshop(s)
                  </Badge>
                </div>

                {(data.collegeWorkshops || []).length === 0 ? (
                  <EmptyState
                    title="No college workshops scheduled"
                    description="Schedule a college workshop above to publish it on the public College Workshop page."
                  />
                ) : (
                  <div className="space-y-4">
                    {(data.collegeWorkshops || []).map((cw) => {
                      const regs = (data.collegeWorkshopRegistrations || []).filter(
                        (r) => r.workshop_id === cw.id
                      );
                      const pendingCount = regs.filter((r) => !r.certificate_issued).length;
                      const chosenType = collegeWorkshopCertType[cw.id] || "participation";
                      const daysText =
                        cw.days_label?.trim() ||
                        `${cw.days_count || 1} ${Number(cw.days_count || 1) === 1 ? "Day" : "Days"}`;
                      const isEditing = editingCollegeWorkshop?.id === cw.id;

                      return (
                        <div
                          key={cw.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant={cw.is_published ? "success" : "warning"}>
                                  {cw.is_published ? "PUBLISHED" : "DRAFT (HIDDEN)"}
                                </Badge>
                                <Badge variant="cyan">{daysText}</Badge>
                                <Badge variant={cw.status === "completed" ? "success" : "purple"}>
                                  {cw.status.toUpperCase()}
                                </Badge>
                                <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                                  <Calendar className="h-3.5 w-3.5" />
                                  {formatDate(cw.workshop_date)} &bull; {regs.length} student(s)
                                </span>
                              </div>
                              <h4 className="font-bold text-base">{cw.title}</h4>
                              {cw.venue_college && (
                                <p className="text-xs text-slate-500">
                                  College: {cw.venue_college}
                                </p>
                              )}
                              {cw.members_going && (
                                <p className="text-xs text-slate-600 dark:text-slate-300">
                                  <strong>Members Going:</strong> {cw.members_going}
                                </p>
                              )}
                              {cw.schedule_details && (
                                <p className="text-xs text-slate-500 whitespace-pre-line">
                                  <strong>Schedule:</strong> {cw.schedule_details}
                                </p>
                              )}
                              {cw.whatsapp_group_link && (
                                <a
                                  href={cw.whatsapp_group_link}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  {cw.whatsapp_group_link}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                variant={cw.is_published ? "outline" : "primary"}
                                onClick={() =>
                                  runAction(
                                    "/api/admin/college-workshops",
                                    "PATCH",
                                    {
                                      action: "toggle_publish",
                                      workshopId: cw.id,
                                      isPublished: !cw.is_published,
                                    },
                                    cw.is_published
                                      ? "Workshop Unpublished"
                                      : "Workshop Published"
                                  )
                                }
                              >
                                {cw.is_published ? "Unpublish" : "Publish Workshop"}
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setEditingCollegeWorkshop(
                                    isEditing
                                      ? null
                                      : {
                                          id: cw.id,
                                          title: cw.title,
                                          workshopDate: String(cw.workshop_date).slice(0, 10),
                                          daysCount: String(cw.days_count || 1),
                                          daysLabel: cw.days_label || "",
                                          scheduleDetails: cw.schedule_details || "",
                                          membersGoing: cw.members_going || "",
                                          venueCollege: cw.venue_college || "",
                                          whatsappGroupLink: cw.whatsapp_group_link || "",
                                        }
                                  )
                                }
                              >
                                {isEditing ? "Close Edit" : "Edit"}
                              </Button>

                              <Select
                                value={cw.status}
                                onChange={(e) =>
                                  runAction(
                                    "/api/admin/college-workshops",
                                    "PATCH",
                                    { workshopId: cw.id, status: e.target.value },
                                    "Workshop Status Updated"
                                  )
                                }
                                className="h-9 text-xs w-32"
                              >
                                <option value="upcoming">Upcoming</option>
                                <option value="live">Live</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                              </Select>

                              <Select
                                value={chosenType}
                                onChange={(e) =>
                                  setCollegeWorkshopCertType({
                                    ...collegeWorkshopCertType,
                                    [cw.id]: e.target.value as
                                      | "participation"
                                      | "appreciation"
                                      | "completion",
                                  })
                                }
                                className="h-9 text-xs w-44"
                              >
                                <option value="participation">Participation Certificate</option>
                                <option value="appreciation">Appreciation Certificate</option>
                                <option value="completion">Completion Certificate</option>
                              </Select>

                              <Button
                                size="sm"
                                variant="cyan"
                                disabled={pendingCount === 0}
                                onClick={() =>
                                  runAction(
                                    "/api/admin/college-workshops",
                                    "PATCH",
                                    {
                                      action: "approve_all_certificates",
                                      workshopId: cw.id,
                                      certificateType: chosenType,
                                    },
                                    "College Workshop Certificates Issued & Emailed"
                                  )
                                }
                              >
                                <Award className="h-3.5 w-3.5" />
                                Email All Certs ({pendingCount})
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                onClick={() =>
                                  setConfirmDeleteCollegeWorkshop({ id: cw.id, title: cw.title })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </Button>
                            </div>
                          </div>

                          {isEditing && editingCollegeWorkshop && (
                            <div className="rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/40 dark:bg-violet-950/20 p-4 space-y-3">
                              <p className="text-xs font-bold text-violet-800 dark:text-violet-300">
                                Edit College Workshop Details
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <Input
                                  placeholder="Workshop Title"
                                  value={editingCollegeWorkshop.title}
                                  onChange={(e) =>
                                    setEditingCollegeWorkshop({
                                      ...editingCollegeWorkshop,
                                      title: e.target.value,
                                    })
                                  }
                                />
                                <Input
                                  type="date"
                                  value={editingCollegeWorkshop.workshopDate}
                                  onChange={(e) =>
                                    setEditingCollegeWorkshop({
                                      ...editingCollegeWorkshop,
                                      workshopDate: e.target.value,
                                    })
                                  }
                                />
                                <Input
                                  type="number"
                                  min={1}
                                  placeholder="Days"
                                  value={editingCollegeWorkshop.daysCount}
                                  onChange={(e) =>
                                    setEditingCollegeWorkshop({
                                      ...editingCollegeWorkshop,
                                      daysCount: e.target.value,
                                    })
                                  }
                                />
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <Input
                                  placeholder="Members Going"
                                  value={editingCollegeWorkshop.membersGoing}
                                  onChange={(e) =>
                                    setEditingCollegeWorkshop({
                                      ...editingCollegeWorkshop,
                                      membersGoing: e.target.value,
                                    })
                                  }
                                />
                                <CollegeAutocompleteInput
                                  placeholder="College Name"
                                  value={editingCollegeWorkshop.venueCollege}
                                  onChange={(val) =>
                                    setEditingCollegeWorkshop({
                                      ...editingCollegeWorkshop,
                                      venueCollege: val,
                                    })
                                  }
                                />
                                <Input
                                  placeholder="WhatsApp Group Link"
                                  value={editingCollegeWorkshop.whatsappGroupLink}
                                  onChange={(e) =>
                                    setEditingCollegeWorkshop({
                                      ...editingCollegeWorkshop,
                                      whatsappGroupLink: e.target.value,
                                    })
                                  }
                                />
                              </div>
                              <Textarea
                                rows={2}
                                placeholder="Workshop Schedule Details"
                                value={editingCollegeWorkshop.scheduleDetails}
                                onChange={(e) =>
                                  setEditingCollegeWorkshop({
                                    ...editingCollegeWorkshop,
                                    scheduleDetails: e.target.value,
                                  })
                                }
                              />
                              <div className="flex justify-end gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setEditingCollegeWorkshop(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={async () => {
                                    const ok = await runAction(
                                      "/api/admin/college-workshops",
                                      "PATCH",
                                      {
                                        action: "update",
                                        workshopId: cw.id,
                                        title: editingCollegeWorkshop.title,
                                        workshopDate: editingCollegeWorkshop.workshopDate,
                                        daysCount: Number(editingCollegeWorkshop.daysCount || 1),
                                        daysLabel: editingCollegeWorkshop.daysLabel,
                                        scheduleDetails: editingCollegeWorkshop.scheduleDetails,
                                        membersGoing: editingCollegeWorkshop.membersGoing,
                                        venueCollege: editingCollegeWorkshop.venueCollege,
                                        whatsappGroupLink: editingCollegeWorkshop.whatsappGroupLink,
                                      },
                                      "College Workshop Updated"
                                    );
                                    if (ok) setEditingCollegeWorkshop(null);
                                  }}
                                >
                                  Save Changes
                                </Button>
                              </div>
                            </div>
                          )}

                          {regs.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                              <p className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5" />
                                Registered Students ({regs.length})
                              </p>
                              {regs.map((r) => (
                                <div
                                  key={r.id}
                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-900/50 px-3 py-2 text-xs"
                                >
                                  <div>
                                    <p className="font-bold">
                                      {r.student_name}{" "}
                                      <span className="font-mono font-normal text-slate-500">
                                        ({r.student_email})
                                      </span>
                                      {r.otp_verified && (
                                        <span className="ml-2 inline-block rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                                          OTP Verified
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {r.college_name} &bull; Branch: {r.branch}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    {r.certificate_issued ? (
                                      <Badge variant="success">
                                        Issued: {r.certificate_code} (
                                        {(r.certificate_type || "participation").toUpperCase()})
                                      </Badge>
                                    ) : (
                                      <Button
                                        size="sm"
                                        variant="primary"
                                        onClick={() =>
                                          runAction(
                                            "/api/admin/college-workshops",
                                            "PATCH",
                                            {
                                              action: "approve_certificate",
                                              registrationId: r.id,
                                              certificateType: chosenType,
                                            },
                                            `Certificate Sent to ${r.student_email}`
                                          )
                                        }
                                      >
                                        Issue &amp; Email Cert
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* PAYMENTS */}
          {tab === "payments" && (
            <Card className="overflow-x-auto">
              <div className="p-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-lg">Transactions & Refund Management</h3>
                <div className="flex gap-2">
                  <a href="/api/admin/reports?type=payments&format=csv">
                    <Button size="sm" variant="outline">CSV Report</Button>
                  </a>
                  <a href="/api/admin/reports?type=payments&format=pdf">
                    <Button size="sm" variant="primary">PDF Report</Button>
                  </a>
                </div>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-4">Receipt</th>
                    <th className="p-4">Student</th>
                    <th className="p-4">Course</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="p-4 font-mono text-xs">{p.receipt_number || "N/A"}</td>
                      <td className="p-4 font-medium">{p.student_name}</td>
                      <td className="p-4 text-slate-500">{p.course_title || "Program"}</td>
                      <td className="p-4 font-bold">{formatCurrency(p.amount)}</td>
                      <td className="p-4">
                        <Badge
                          variant={
                            p.status === "paid"
                              ? "success"
                              : p.status === "refunded"
                              ? "warning"
                              : "danger"
                          }
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="p-4">
                        {p.status === "paid" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              runAction(
                                "/api/admin/payments",
                                "POST",
                                { paymentId: p.id, action: "refund" },
                                "Payment Refunded"
                              )
                            }
                          >
                            Issue Refund
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {/* CERTIFICATES & CAMERA REVIEWS */}
          {tab === "certificates" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <h3 className="font-bold text-lg">Issued & Pending Certificates</h3>
                {data.certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <code className="font-mono font-bold text-sm">
                          {cert.certificate_code}
                        </code>
                        <Badge
                          variant={
                            cert.status === "valid"
                              ? "success"
                              : cert.status === "pending_approval"
                              ? "warning"
                              : "danger"
                          }
                        >
                          {cert.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {cert.recipient_name} — {cert.program_title} (Issued {cert.issue_date})
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <a href={`/verify/${cert.certificate_code}`} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline">Verify Page</Button>
                      </a>
                      {cert.status === "pending_approval" && (
                        <Button
                          size="sm"
                          variant="cyan"
                          onClick={() =>
                            runAction(
                              "/api/admin/certificates",
                              "POST",
                              { action: "approve", certificateId: cert.id },
                              "Certificate Approved"
                            )
                          }
                        >
                          Approve
                        </Button>
                      )}
                      {cert.status !== "revoked" && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            runAction(
                              "/api/admin/certificates",
                              "POST",
                              {
                                action: "revoke",
                                certificateId: cert.id,
                                reason: "Revoked by Admin inspection",
                              },
                              "Certificate Revoked"
                            )
                          }
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </Card>

              <Card className="p-6 space-y-4">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Camera className="h-5 w-5 text-violet-600" />
                  Camera Assessment Integrity Reviews
                </h3>
                {data.cameraVerifications.length === 0 ? (
                  <EmptyState
                    title="No camera assessment logs yet"
                    description="Final exam camera verifications and flagged integrity events appear here."
                  />
                ) : (
                  data.cameraVerifications.map((cv) => (
                    <div
                      key={cv.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
                    >
                      <div className="flex items-center gap-3">
                        {cv.snapshot_url && (
                          <img
                            src={cv.snapshot_url}
                            alt="Verification snapshot"
                            className="h-12 w-16 rounded-lg object-cover border"
                          />
                        )}
                        <div>
                          <p className="font-bold text-sm">
                            {cv.student_name} — {cv.exam_title}
                          </p>
                          <p className="text-xs text-slate-500">
                            Method: {cv.verification_method} • Interruptions: {cv.interruption_count} •{" "}
                            {cv.flag_reason || "Clean session"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={cv.flagged ? "warning" : "success"}>
                          {cv.review_status}
                        </Badge>
                        {cv.review_status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              variant="cyan"
                              onClick={() =>
                                runAction(
                                  "/api/admin/operations",
                                  "PATCH",
                                  {
                                    action: "review_camera",
                                    verificationId: cv.id,
                                    reviewStatus: "cleared",
                                  },
                                  "Assessment Cleared"
                                )
                              }
                            >
                              Clear
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                runAction(
                                  "/api/admin/operations",
                                  "PATCH",
                                  {
                                    action: "review_camera",
                                    verificationId: cv.id,
                                    reviewStatus: "rejected",
                                  },
                                  "Attempt Rejected"
                                )
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}

          {/* HOMEPAGE CMS */}
          {tab === "cms" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-5 border-orange-200 dark:border-orange-900/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <Badge variant="warning">Admin Brand Control</Badge>
                    <h3 className="font-bold text-lg mt-1">Website Logo Manager</h3>
                    <p className="text-xs text-slate-500">
                      Choose a built-in high-resolution Grindit Up logo or upload your own custom PNG/SVG/JPG logo. Changes apply site-wide (Navbar, Footer, Portals &amp; Auth pages).
                    </p>
                  </div>
                  <Button
                    type="button"
                    disabled={savingAppearance}
                    onClick={async () => {
                      const res = await saveAppearanceToServer({
                        logoPreset: selectedLogoPreset,
                        customLogoUrl: customLogoInput.trim(),
                      });
                      if (res.ok) {
                        toast({
                          type: "success",
                          title: "Website Logo Published",
                          description: "Updated website logo for all visitors and portals.",
                        });
                      } else {
                        toast({
                          type: "error",
                          title: "Save Failed",
                          description: res.error || "Unable to save logo configuration.",
                        });
                      }
                    }}
                  >
                    {savingAppearance ? "Saving Logo..." : "Save Logo for All Users"}
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: "grinditup-circle-arrow" as BrandLogoPresetId,
                        label: "Spiral G Arrow (Default)",
                        desc: "Double-ring G with coral arrow & GRiNDiT UP",
                      },
                      {
                        id: "grinditup-inline-g" as BrandLogoPresetId,
                        label: "G> rindit Up (Inline Lockup)",
                        desc: "Coral G> emblem inline with slate rind & coral it Up",
                      },
                      {
                        id: "grinditup-arrow" as BrandLogoPresetId,
                        label: "GRINDIT UP Arrow (HD)",
                        desc: "Rising orange-gold arrow behind GRINDIT UP",
                      },
                      {
                        id: "coral-g-chevron" as BrandLogoPresetId,
                        label: "Coral G> Emblem",
                        desc: "Coral G> symbol with grinditup lowercase",
                      },
                      {
                        id: "dark-g-chevron" as BrandLogoPresetId,
                        label: "Dark G> + Coral Dots",
                        desc: "Stacked dark G> with orange i-dots",
                      },
                      {
                        id: "custom" as BrandLogoPresetId,
                        label: "Custom Uploaded Logo",
                        desc: "Use your own uploaded logo image or URL",
                      },
                    ] as const
                  ).map((opt) => {
                    const active = selectedLogoPreset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedLogoPreset(opt.id);
                          setLogoConfig(opt.id, customLogoInput);
                        }}
                        className={`rounded-xl border p-3.5 text-left space-y-2.5 cursor-pointer transition-all ${
                          active
                            ? "border-2 border-orange-500 bg-orange-50/40 dark:bg-orange-950/20 shadow-sm"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        }`}
                      >
                        <div className="h-16 flex items-center justify-center rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 px-2 overflow-hidden">
                          {opt.id === "custom" && !customLogoInput.trim() ? (
                            <span className="text-[11px] font-semibold text-slate-400">
                              Upload below
                            </span>
                          ) : (
                            <GrinditUpLogo
                              forcePreset={opt.id}
                              previewCustomUrl={customLogoInput}
                              size="sm"
                              layout={opt.id === "grinditup-circle-arrow" ? "stacked" : "horizontal"}
                            />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-bold">{opt.label}</p>
                            {active && <CheckCircle2 className="h-3.5 w-3.5 text-orange-500 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                  <ImageUploader
                    label="Custom Website Logo Upload / URL (PNG, SVG, JPG)"
                    value={customLogoInput}
                    onChange={(url) => {
                      setCustomLogoInput(url);
                      if (url.trim()) {
                        setSelectedLogoPreset("custom");
                        setLogoConfig("custom", url);
                      }
                    }}
                    fallbackSeed="grinditup"
                    rounded="xl"
                  />
                </div>
              </Card>

              <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-violet-200 dark:border-violet-800/70">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Palette className="h-5 w-5 text-[var(--primary)]" />
                    <h3 className="font-bold text-lg">
                      Site Theme, Dark / Light Mode &amp; Font Studio (Admin Only)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Active Mode: <strong className="uppercase">{mode}</strong> • Theme:{" "}
                    <strong>{getPresetById(activePresetId)?.name || activePresetId}</strong> • Font:{" "}
                    <strong>{getFontPresetById(fontId).name}</strong> ({fontScale})
                  </p>
                </div>
                <Button type="button" onClick={() => setStudioOpen(true)}>
                  <Palette className="h-4 w-4" />
                  Customize Theme &amp; Font
                </Button>
              </Card>

              <Card className="p-6 space-y-4">
                <h3 className="font-bold text-lg">Homepage Hero & Announcement Text</h3>
                <div>
                  <label className="text-xs font-semibold">Hero Headline</label>
                  <Input
                    value={heroForm.heroHeadline}
                    onChange={(e) => setHeroForm({ ...heroForm, heroHeadline: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Hero Description</label>
                  <Textarea
                    value={heroForm.heroDescription}
                    onChange={(e) => setHeroForm({ ...heroForm, heroDescription: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Announcement Banner</label>
                  <Input
                    value={heroForm.announcementBanner}
                    onChange={(e) =>
                      setHeroForm({ ...heroForm, announcementBanner: e.target.value })
                    }
                    className="mt-1"
                  />
                </div>
                <Button
                  onClick={() =>
                    runAction(
                      "/api/admin/homepage",
                      "PUT",
                      {
                        sectionKey: "brand",
                        content: {
                          name: "GRINDIT UP",
                          tagline: "Learn Skills. Build Careers. Shape Your Future.",
                          ...heroForm,
                        },
                      },
                      "Homepage Brand Text Updated"
                    )
                  }
                >
                  Save Hero & Banner
                </Button>
              </Card>

              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-lg">
                      Leadership Profile Blocks ({leadersForm.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Edit existing blocks, upload photos from device or internet, or add new blocks to showcase on the homepage.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setLeadersForm([
                        ...leadersForm,
                        {
                          id: `leader-${Date.now()}`,
                          roleTitle: "Team Lead",
                          name: "",
                          bio: "",
                          imageUrl: "",
                        },
                      ])
                    }
                  >
                    <Plus className="h-4 w-4" /> Add Block
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {leadersForm.map((leader, idx) => (
                    <div
                      key={leader.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <Badge variant="purple">Block #{idx + 1}: {leader.roleTitle || "New Block"}</Badge>
                        {leadersForm.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setLeadersForm(leadersForm.filter((_, i) => i !== idx))
                            }
                            className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        )}
                      </div>
                      <Input
                        placeholder="Role Title"
                        value={leader.roleTitle}
                        onChange={(e) => {
                          const copy = [...leadersForm];
                          copy[idx] = { ...copy[idx], roleTitle: e.target.value };
                          setLeadersForm(copy);
                        }}
                      />
                      <Input
                        placeholder="Full Name"
                        value={leader.name}
                        onChange={(e) => {
                          const copy = [...leadersForm];
                          copy[idx] = { ...copy[idx], name: e.target.value };
                          setLeadersForm(copy);
                        }}
                      />
                      <ImageUploader
                        label="Leader Photo"
                        value={leader.imageUrl}
                        onChange={(url) => {
                          const copy = [...leadersForm];
                          copy[idx] = { ...copy[idx], imageUrl: url };
                          setLeadersForm(copy);
                        }}
                        fallbackSeed={leader.name || `Leader ${idx + 1}`}
                        rounded="xl"
                      />
                      <Textarea
                        placeholder="Short bio"
                        value={leader.bio}
                        onChange={(e) => {
                          const copy = [...leadersForm];
                          copy[idx] = { ...copy[idx], bio: e.target.value };
                          setLeadersForm(copy);
                        }}
                      />
                    </div>
                  ))}
                </div>
                <Button
                  onClick={() =>
                    runAction(
                      "/api/admin/homepage",
                      "PUT",
                      { sectionKey: "leadership", content: leadersForm },
                      "Leadership Profiles Saved"
                    )
                  }
                >
                  Save All Leadership Blocks
                </Button>
              </Card>

              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-lg">
                      Homepage Showcase & Gallery Images ({galleryForm.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Upload workshop, internship, event, or achievement images to showcase in the Grindit Up Homepage Gallery.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setGalleryForm([
                        ...galleryForm,
                        {
                          id: `gal-${Date.now()}`,
                          title: "",
                          category: "Events",
                          imageUrl: "",
                          caption: "",
                        },
                      ])
                    }
                  >
                    <Plus className="h-4 w-4" /> Add Showcase Image
                  </Button>
                </div>

                {galleryForm.length === 0 ? (
                  <EmptyState
                    title="No showcase images yet"
                    description="Click '+ Add Showcase Image' to upload local photos or paste image links from the internet."
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {galleryForm.map((item, idx) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <Badge variant="cyan">Showcase #{idx + 1}</Badge>
                          <button
                            type="button"
                            onClick={() =>
                              setGalleryForm(galleryForm.filter((_, i) => i !== idx))
                            }
                            className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        </div>
                        <Input
                          placeholder="Image Title (e.g. Summer Hackathon Demo Day)"
                          value={item.title}
                          onChange={(e) => {
                            const copy = [...galleryForm];
                            copy[idx] = { ...copy[idx], title: e.target.value };
                            setGalleryForm(copy);
                          }}
                        />
                        <Select
                          value={item.category}
                          onChange={(e) => {
                            const copy = [...galleryForm];
                            copy[idx] = {
                              ...copy[idx],
                              category: e.target.value as HomepageGalleryItem["category"],
                            };
                            setGalleryForm(copy);
                          }}
                        >
                          <option value="Workshops">Workshops</option>
                          <option value="Internships">Internships</option>
                          <option value="Student Activities">Student Activities</option>
                          <option value="Events">Events</option>
                          <option value="Guest Lectures">Guest Lectures</option>
                          <option value="Achievements">Achievements</option>
                        </Select>
                        <ImageUploader
                          label="Showcase Image"
                          value={item.imageUrl}
                          onChange={(url) => {
                            const copy = [...galleryForm];
                            copy[idx] = { ...copy[idx], imageUrl: url };
                            setGalleryForm(copy);
                          }}
                          fallbackSeed={item.title || `Showcase ${idx + 1}`}
                          rounded="xl"
                        />
                        <Input
                          placeholder="Short caption..."
                          value={item.caption}
                          onChange={(e) => {
                            const copy = [...galleryForm];
                            copy[idx] = { ...copy[idx], caption: e.target.value };
                            setGalleryForm(copy);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  onClick={() =>
                    runAction(
                      "/api/admin/homepage",
                      "PUT",
                      { sectionKey: "gallery", content: galleryForm },
                      "Homepage Showcase Gallery Updated"
                    )
                  }
                >
                  Save Homepage Showcase Gallery
                </Button>
              </Card>
            </div>
          )}

          {/* COLLEGES, EMAILS & AUDIT LOGS */}
          {tab === "operations" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <h3 className="font-bold text-lg">College Partnerships & Batch Management</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <Input
                    placeholder="College Name"
                    value={newCollege.collegeName}
                    onChange={(e) => setNewCollege({ ...newCollege, collegeName: e.target.value })}
                  />
                  <Input
                    placeholder="Contact Person"
                    value={newCollege.contactPerson}
                    onChange={(e) => setNewCollege({ ...newCollege, contactPerson: e.target.value })}
                  />
                  <Input
                    placeholder="Contact Email"
                    value={newCollege.contactEmail}
                    onChange={(e) => setNewCollege({ ...newCollege, contactEmail: e.target.value })}
                  />
                  <Input
                    placeholder="Batch Name"
                    value={newCollege.batchName}
                    onChange={(e) => setNewCollege({ ...newCollege, batchName: e.target.value })}
                  />
                </div>
                <Button
                  size="sm"
                  onClick={() =>
                    runAction(
                      "/api/admin/operations",
                      "POST",
                      newCollege,
                      "College Partnership Added"
                    )
                  }
                >
                  Add College Partnership
                </Button>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  {data.collegePartnerships.map((cp) => (
                    <div
                      key={cp.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-xs space-y-1"
                    >
                      <p className="font-bold text-sm">{cp.college_name}</p>
                      <p className="text-slate-500">
                        {cp.city}, {cp.state} • Batch: {cp.batch_name}
                      </p>
                      <p>
                        {cp.student_count} students • {cp.course_title || "Custom Track"}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-lg flex items-center gap-2">
                    <Mail className="h-5 w-5 text-cyan-500" /> Email Delivery Logs
                  </h3>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      runAction("/api/admin/reports", "POST", {}, "Retried Failed Emails")
                    }
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry Failed
                  </Button>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {data.emailLogs.map((el) => (
                    <div
                      key={el.id}
                      className="flex items-center justify-between text-xs rounded-lg bg-slate-50 dark:bg-slate-800/50 p-2.5"
                    >
                      <div>
                        <p className="font-semibold">{el.recipient_email} — {el.subject}</p>
                        <p className="text-slate-500">{el.provider} • {formatDate(el.created_at)}</p>
                      </div>
                      <Badge variant={el.status === "sent" ? "success" : "warning"}>
                        {el.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Security & Admin Audit Logs</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {data.auditLogs.map((al) => (
                    <div
                      key={al.id}
                      className="flex items-center justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-2"
                    >
                      <div>
                        <code className="font-mono font-bold text-violet-700 dark:text-cyan-400">
                          {al.action}
                        </code>{" "}
                        <span>
                          on {al.entity_type} by {al.actor_name || "System"} ({al.actor_role || "system"})
                        </span>
                      </div>
                      <span className="text-slate-400">{formatDate(al.created_at)}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmSuspend)}
        title={
          confirmSuspend?.nextStatus === "suspended"
            ? `Suspend ${confirmSuspend?.name}?`
            : `Activate ${confirmSuspend?.name}?`
        }
        description="This immediately updates server-side session authorization and is recorded in the Admin audit log."
        confirmLabel={
          confirmSuspend?.nextStatus === "suspended" ? "Suspend Account" : "Activate Account"
        }
        onCancel={() => setConfirmSuspend(null)}
        onConfirm={async () => {
          if (!confirmSuspend) return;
          await runAction(
            "/api/admin/users",
            "PATCH",
            { userId: confirmSuspend.id, status: confirmSuspend.nextStatus },
            "Account Status Updated"
          );
          setConfirmSuspend(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteUser)}
        title={`Delete ${confirmDeleteUser?.name}?`}
        description={`Permanently remove ${confirmDeleteUser?.email || "this user"} and all associated profile/enrollment data? This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        onCancel={() => setConfirmDeleteUser(null)}
        onConfirm={async () => {
          if (!confirmDeleteUser) return;
          await runAction(
            "/api/admin/users",
            "DELETE",
            { userId: confirmDeleteUser.id },
            "User Deleted"
          );
          setConfirmDeleteUser(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteCourse)}
        title={`Delete course "${confirmDeleteCourse?.title}"?`}
        description={`Permanently delete ${confirmDeleteCourse?.code || "this course"} along with its modules, lessons, exams, and enrollments? This action cannot be undone.`}
        confirmLabel="Delete Course"
        onCancel={() => setConfirmDeleteCourse(null)}
        onConfirm={async () => {
          if (!confirmDeleteCourse) return;
          await runAction(
            `/api/admin/courses?id=${encodeURIComponent(confirmDeleteCourse.id)}`,
            "DELETE",
            undefined,
            "Course Deleted"
          );
          setConfirmDeleteCourse(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteWorkshop)}
        title={`Delete workshop "${confirmDeleteWorkshop?.title}"?`}
        description="Permanently delete this workshop and its pending registrations? Existing issued certificates remain verifiable."
        confirmLabel="Delete Workshop"
        onCancel={() => setConfirmDeleteWorkshop(null)}
        onConfirm={async () => {
          if (!confirmDeleteWorkshop) return;
          await runAction(
            `/api/admin/workshops?id=${encodeURIComponent(confirmDeleteWorkshop.id)}`,
            "DELETE",
            undefined,
            "Workshop Deleted"
          );
          setConfirmDeleteWorkshop(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteCollegeWorkshop)}
        title={`Delete college workshop "${confirmDeleteCollegeWorkshop?.title}"?`}
        description="Permanently delete this college workshop and its pending student registrations? Existing issued certificates remain verifiable."
        confirmLabel="Delete College Workshop"
        onCancel={() => setConfirmDeleteCollegeWorkshop(null)}
        onConfirm={async () => {
          if (!confirmDeleteCollegeWorkshop) return;
          await runAction(
            `/api/admin/college-workshops?id=${encodeURIComponent(
              confirmDeleteCollegeWorkshop.id
            )}`,
            "DELETE",
            undefined,
            "College Workshop Deleted"
          );
          setConfirmDeleteCollegeWorkshop(null);
        }}
      />

      {idCardModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Faculty Institution ID Card Verification"
        >
          <Card className="w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="flex items-start justify-between gap-3 p-5 border-b border-[var(--border)]">
              <div>
                <Badge variant="purple">Institution ID Verification</Badge>
                <h3 className="text-lg font-bold mt-1">{idCardModal.fullName}</h3>
                <p className="text-xs text-slate-500">
                  {idCardModal.email}
                  {idCardModal.institutionName
                    ? ` • ${idCardModal.institutionName}`
                    : ""}
                </p>
                {(idCardModal.qualification || idCardModal.specialization) && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {idCardModal.qualification || "Faculty"}
                    {idCardModal.specialization
                      ? ` • ${idCardModal.specialization}`
                      : ""}
                    {idCardModal.experienceYears
                      ? ` • ${idCardModal.experienceYears} yrs exp`
                      : ""}
                  </p>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIdCardModal(null)}
              >
                Close
              </Button>
            </div>

            <div className="p-5 bg-slate-100/70 dark:bg-slate-950/70 flex flex-col items-center justify-center gap-3">
              {/\.pdf(\?.*)?$/i.test(idCardModal.idCardUrl) ? (
                <iframe
                  src={idCardModal.idCardUrl}
                  title="Faculty Institution ID Card PDF"
                  className="w-full h-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                />
              ) : (
                <img
                  src={idCardModal.idCardUrl}
                  alt={`${idCardModal.fullName} Institution ID Card`}
                  className="max-h-96 w-auto max-w-full rounded-xl border border-slate-200 dark:border-slate-700 object-contain bg-white"
                />
              )}
              <a
                href={idCardModal.idCardUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-cyan-400 hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Full Size in New Tab
              </a>
            </div>

            {idCardModal.status === "pending_verification" && (
              <div className="flex flex-wrap items-center justify-end gap-2 p-4 border-t border-[var(--border)]">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    const target = idCardModal;
                    setIdCardModal(null);
                    await runAction(
                      "/api/admin/users",
                      "PATCH",
                      { userId: target.id, status: "suspended" },
                      `${target.fullName} Rejected`
                    );
                  }}
                >
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </Button>
                <Button
                  size="sm"
                  variant="cyan"
                  onClick={async () => {
                    const target = idCardModal;
                    setIdCardModal(null);
                    await runAction(
                      "/api/admin/users",
                      "PATCH",
                      { userId: target.id, status: "active" },
                      `${target.fullName} Verified & Approved`
                    );
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verify &amp; Approve
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}
      {editingCurriculum && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Course Modules and Content"
        >
          <Card className="w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between gap-3 p-5 border-b border-[var(--border)]">
              <div>
                <Badge variant="purple">Course Curriculum Builder</Badge>
                <h3 className="text-lg font-bold mt-1">{editingCurriculum.title}</h3>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditingCurriculum(null)}
              >
                Close
              </Button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {!editingCurriculum.loading && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold">Choose Course Mentor</p>
                    <p className="text-[11px] text-slate-500">
                      Assigned Mentor tracks every enrolled student&apos;s completed modules, quizzes, and assignments for this course.
                    </p>
                  </div>
                  <Select
                    value={editingCurriculum.mentorId}
                    onChange={(e) =>
                      setEditingCurriculum((prev) =>
                        prev ? { ...prev, mentorId: e.target.value } : null
                      )
                    }
                    className="sm:w-64 bg-white dark:bg-slate-950"
                  >
                    <option value="">Select Mentor (Optional)</option>
                    {(data?.mentors || [])
                      .filter((m) => !m.user_status || m.user_status === "active")
                      .map((m) => {
                        const busyElsewhere = Boolean(
                          m.locked_course_id && m.locked_course_id !== editingCurriculum.courseId
                        );
                        return (
                          <option key={m.id} value={m.id} disabled={busyElsewhere}>
                            {m.display_name}
                            {busyElsewhere
                              ? ` (Busy: ${m.locked_course_title})`
                              : ` (${m.specialization || m.availability_status})`}
                          </option>
                        );
                      })}
                  </Select>
                </div>
              )}
              {editingCurriculum.loading ? (
                <LoadingState label="Loading course modules..." />
              ) : (
                <CourseCurriculumBuilder
                  value={editingCurriculum.state}
                  onChange={(next) =>
                    setEditingCurriculum((prev) => (prev ? { ...prev, state: next } : null))
                  }
                />
              )}
            </div>
            <div className="flex items-center justify-end gap-2 p-4 border-t border-[var(--border)]">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditingCurriculum(null)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={editingCurriculum.loading || editingCurriculum.saving}
                onClick={async () => {
                  if (!editingCurriculum) return;
                  setEditingCurriculum((prev) => (prev ? { ...prev, saving: true } : null));
                  const ok = await runAction(
                    "/api/admin/curriculum",
                    "PUT",
                    {
                      courseId: editingCurriculum.courseId,
                      mentorId: editingCurriculum.mentorId || null,
                      ...serializeCurriculumPayload(editingCurriculum.state),
                    },
                    "Course Modules & Mentor Updated"
                  );
                  if (ok) {
                    setEditingCurriculum(null);
                  } else {
                    setEditingCurriculum((prev) => (prev ? { ...prev, saving: false } : null));
                  }
                }}
              >
                {editingCurriculum.saving ? "Saving..." : "Save Modules & Curriculum"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </PortalShell>
  );
}
