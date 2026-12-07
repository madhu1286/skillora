"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from "lucide-react";
import { PublicNavbar } from "@/components/navbar/PublicNavbar";
import { Footer } from "@/components/layouts/Footer";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { INDIA_STATES } from "@/lib/data/india-colleges";
import { useLocationColleges } from "@/lib/hooks/use-location-colleges";
import { formatCurrency } from "@/lib/utils";

interface RazorpayCheckoutResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayWindow {
  Razorpay?: new (options: Record<string, unknown>) => {
    open: () => void;
    on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
  };
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    const win = window as unknown as RazorpayWindow;
    if (win.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface CourseOpt {
  id: string;
  course_code: string;
  title: string;
  slug: string;
  duration: string;
  fee_amount: string;
}

interface MentorOpt {
  id: string;
  display_name: string;
  photo_url: string | null;
  qualification: string;
  experience_years: number;
  specialization: string;
  availability_status: string;
}

function RegistrationWizard() {
  const params = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const courseParam = params.get("course") || "";

  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(courseParam);
  const [mentors, setMentors] = useState<MentorOpt[]>([]);
  const [unmetPrereqs, setUnmetPrereqs] = useState<Array<{ id: string; title: string; slug: string }>>([]);
  const [loggedInUser, setLoggedInUser] = useState<{ full_name: string; email: string; phone: string | null } | null>(null);
  const [razorpayConfig, setRazorpayConfig] = useState<{ mode: string; keyId: string }>({
    mode: "test_mode",
    keyId: "",
  });

  const [form, setForm] = useState({
    fullName: "",
    dob: "",
    place: "",
    state: "",
    pincode: "",
    collegeName: "",
    rollNumber: "",
    phone: "",
    gmail: "",
    academicYear: "2025-2026",
    currentSemester: "6th Semester",
    preferredMentorId: "",
  });

  const [paymentMethod, setPaymentMethod] = useState("upi_gpay");
  const [orderInfo, setOrderInfo] = useState<{
    orderId: string;
    amountInr: number;
    amountPaise?: number;
    currency?: string;
    keyId?: string;
    mode: string;
    receipt: string;
    testCheckoutCredentials?: { paymentId?: string; signature?: string };
  } | null>(null);
  const [verifiedReceipt, setVerifiedReceipt] = useState<{
    receiptNumber: string;
    transactionRef: string;
    courseSlug: string;
    whatsappGroupLink?: string | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [missingFields, setMissingFields] = useState<Set<string>>(new Set());
  const [hoveredField, setHoveredField] = useState<string | null>(null);
  const [collegeDropdownOpen, setCollegeDropdownOpen] = useState(false);
  const collegeBoxRef = useRef<HTMLDivElement | null>(null);
  const autoLocationAskedRef = useRef(false);

  const clearMissingField = (field: string) => {
    setMissingFields((prev) => {
      if (!prev.has(field)) return prev;
      const next = new Set(prev);
      next.delete(field);
      return next;
    });
  };

  const {
    colleges: matchingColleges,
    searchingColleges,
    detectingLocation,
    detectedLabel,
    locationError,
    coords,
    requestLocationAccess,
    lookupPincode,
  } = useLocationColleges({
    query: form.collegeName,
    city: form.place,
    state: form.state,
    onDetectedLocation: (loc) => {
      setForm((prev) => ({
        ...prev,
        place: loc.city || prev.place,
        state: loc.state || prev.state,
        pincode: loc.pincode || prev.pincode,
      }));
      if (loc.city) clearMissingField("place");
      if (loc.state) clearMissingField("state");
      if (loc.pincode) clearMissingField("pincode");
    },
  });

  useEffect(() => {
    if (step === 2 && !autoLocationAskedRef.current) {
      autoLocationAskedRef.current = true;
      if (!form.place && !form.state) {
        void requestLocationAccess({ silent: false }).then((loc) => {
          if (loc && (loc.city || loc.state)) {
            toast({
              type: "success",
              title: "Location Detected",
              description: `Showing colleges near ${[loc.city, loc.state].filter(Boolean).join(", ")}.`,
            });
          }
        });
      }
    }
  }, [step, form.place, form.state, requestLocationAccess, toast]);

  const step2Fields: Array<{
    key: Exclude<keyof typeof form, "preferredMentorId">;
    label: string;
    required: boolean;
    type?: string;
  }> = [
    { key: "fullName", label: "Full Name *", required: true },
    { key: "dob", label: "Date of Birth (Optional)", required: false, type: "date" },
    { key: "gmail", label: "Gmail Address *", required: true, type: "email" },
    { key: "phone", label: "Phone Number *", required: true },
    { key: "collegeName", label: "College Name *", required: true },
    { key: "rollNumber", label: "College Roll / Reg Number *", required: true },
    { key: "academicYear", label: "Academic Year *", required: true },
    { key: "currentSemester", label: "Current Semester *", required: true },
    { key: "place", label: "City / Place *", required: true },
    { key: "state", label: "State *", required: true },
    { key: "pincode", label: "Pincode *", required: true },
  ];

  const loadOptions = async (slugToLoad: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/registration/options${slugToLoad ? `?course=${encodeURIComponent(slugToLoad)}` : ""}`
      );
      const data = await res.json();
      setCourses(data.courses || []);
      if (data.selectedCourse) {
        setSelectedSlug(data.selectedCourse.slug);
      }
      setMentors(data.mentors || []);
      setUnmetPrereqs(data.unmetPrerequisites || []);
      setLoggedInUser(data.user || null);
      if (data.razorpay) setRazorpayConfig(data.razorpay);

      if (data.user) {
        setForm((prev) => ({
          ...prev,
          fullName: prev.fullName || data.user.full_name || "",
          gmail: prev.gmail || data.user.email || "",
          phone: prev.phone || data.user.phone || "",
          dob: prev.dob || data.studentProfile?.dob || "",
          place: prev.place || data.studentProfile?.place || "",
          state: prev.state || data.studentProfile?.state || "",
          pincode: prev.pincode || data.studentProfile?.pincode || "",
          collegeName: prev.collegeName || data.studentProfile?.college_name || "",
          rollNumber: prev.rollNumber || data.studentProfile?.roll_number || "",
          academicYear: prev.academicYear || data.studentProfile?.academic_year || "2025-2026",
          currentSemester: prev.currentSemester || data.studentProfile?.current_semester || "6th Semester",
        }));
      }
      if (data.mentors?.[0]) {
        setForm((prev) => ({
          ...prev,
          preferredMentorId: prev.preferredMentorId || data.mentors[0].id,
        }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOptions(courseParam);
  }, [courseParam]);

  const selectedCourse = courses.find((c) => c.slug === selectedSlug) || courses[0];
  const selectedMentor = mentors.find((m) => m.id === form.preferredMentorId);
  const isFreeCourse = Number(selectedCourse?.fee_amount || 0) <= 0;

  const activateEnrolledView = (receipt: {
    receiptNumber: string;
    transactionRef: string;
    courseSlug: string;
    whatsappGroupLink?: string | null;
  }) => {
    setVerifiedReceipt(receipt);
    setStep(6);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("grindit-up-auth-changed"));
    }
    toast({
      type: "success",
      title: "Enrollment Confirmed!",
      description: receipt.whatsappGroupLink
        ? `Receipt ${receipt.receiptNumber} verified. You can join the WhatsApp group or start learning!`
        : `Receipt ${receipt.receiptNumber} verified. Opening your course modules...`,
    });
    if (!receipt.whatsappGroupLink) {
      setTimeout(() => {
        router.push(`/student/courses/${receipt.courseSlug}`);
      }, 900);
    }
  };

  const handleCreateOrder = async () => {
    if (!loggedInUser) {
      toast({
        type: "info",
        title: "Sign in required",
        description: "Please sign in or register before completing payment.",
      });
      router.push(`/login?next=${encodeURIComponent(`/registration?course=${selectedSlug}`)}`);
      return;
    }
    if (!selectedCourse) return;
    setBusy(true);
    try {
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: selectedCourse.id,
          preferredMentorId: form.preferredMentorId || null,
          registrationData: {
            fullName: form.fullName,
            dob: form.dob,
            place: form.place,
            state: form.state,
            pincode: form.pincode,
            collegeName: form.collegeName,
            rollNumber: form.rollNumber,
            phone: form.phone,
            gmail: form.gmail,
            academicYear: form.academicYear,
            currentSemester: form.currentSemester,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order creation failed");
      if (data.freeEnrollment && data.verified) {
        activateEnrolledView({
          receiptNumber: data.receiptNumber,
          transactionRef: data.transactionRef,
          courseSlug: data.courseSlug,
          whatsappGroupLink: data.whatsappGroupLink,
        });
        return;
      }
      setOrderInfo(data);
      setStep(5);
    } catch (err) {
      toast({
        type: "error",
        title: "Order Error",
        description: err instanceof Error ? err.message : "Could not initiate payment",
      });
    } finally {
      setBusy(false);
    }
  };

  const submitVerification = async (params: {
    orderId: string;
    paymentId: string;
    signature: string;
    outcome?: "paid" | "failed" | "pending";
  }) => {
    const res = await fetch("/api/payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: params.orderId,
        paymentId: params.paymentId,
        signature: params.signature,
        paymentMethod,
        simulatedOutcome:
          orderInfo?.mode === "test_mode" ? params.outcome : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.verified) {
      toast({
        type: "error",
        title: data.status === "pending" ? "Payment Pending" : "Payment Failed",
        description:
          data.error || data.message || "Course access remains locked.",
      });
      return;
    }
    activateEnrolledView({
      receiptNumber: data.receiptNumber,
      transactionRef: data.transactionRef,
      courseSlug: data.courseSlug,
      whatsappGroupLink: data.whatsappGroupLink,
    });
  };

  const handleVerifyPayment = async (outcome: "paid" | "failed" | "pending") => {
    if (!orderInfo) return;

    if (orderInfo.mode === "razorpay" && outcome === "paid") {
      setBusy(true);
      const loaded = await loadRazorpayCheckoutScript();
      const win = window as unknown as RazorpayWindow;
      if (!loaded || !win.Razorpay) {
        setBusy(false);
        toast({
          type: "error",
          title: "Razorpay Checkout Unavailable",
          description: "Could not load checkout.razorpay.com. Please check your connection and try again.",
        });
        return;
      }

      const rzp = new win.Razorpay({
        key: orderInfo.keyId || razorpayConfig.keyId,
        amount: orderInfo.amountPaise || Math.round(orderInfo.amountInr * 100),
        currency: orderInfo.currency || "INR",
        name: "GRINDIT UP",
        description: selectedCourse?.title || "Course Enrollment",
        order_id: orderInfo.orderId,
        prefill: {
          name: form.fullName,
          email: form.gmail,
          contact: form.phone,
        },
        notes: {
          receipt: orderInfo.receipt,
          courseCode: selectedCourse?.course_code || "",
        },
        theme: { color: "#6d28d9" },
        handler: async (resp: RazorpayCheckoutResponse) => {
          try {
            await submitVerification({
              orderId: resp.razorpay_order_id,
              paymentId: resp.razorpay_payment_id,
              signature: resp.razorpay_signature,
            });
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });
      rzp.on("payment.failed", (resp) => {
        setBusy(false);
        toast({
          type: "error",
          title: "Payment Failed",
          description:
            resp.error?.description || "Payment was not completed.",
        });
      });
      rzp.open();
      return;
    }

    setBusy(true);
    try {
      await submitVerification({
        orderId: orderInfo.orderId,
        paymentId:
          orderInfo.testCheckoutCredentials?.paymentId || `pay_${Date.now()}`,
        signature: orderInfo.testCheckoutCredentials?.signature || "invalid",
        outcome,
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Preparing enrollment wizard..." />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Badge variant="purple">
            Step {isFreeCourse && step === 6 ? 5 : step} of {isFreeCourse ? 5 : 6}
          </Badge>
          <h1 className="text-3xl font-extrabold mt-1">
            {isFreeCourse ? "Course Enrollment" : "Course Enrollment & Payment"}
          </h1>
        </div>
        {!loggedInUser && (
          <Link href={`/login?next=${encodeURIComponent(`/registration?course=${selectedSlug}`)}`}>
            <Button variant="outline" size="sm">
              Sign in as Student first →
            </Button>
          </Link>
        )}
      </div>

      {/* Stepper bar */}
      <div className={`grid gap-2 ${isFreeCourse ? "grid-cols-5" : "grid-cols-6"}`}>
        {(isFreeCourse
          ? [
              { id: 1, lbl: "Course" },
              { id: 2, lbl: "Details" },
              { id: 3, lbl: "Mentor" },
              { id: 4, lbl: "Confirm" },
              { id: 6, lbl: "Enrolled" },
            ]
          : [
              { id: 1, lbl: "Course" },
              { id: 2, lbl: "Details" },
              { id: 3, lbl: "Mentor" },
              { id: 4, lbl: "Confirm" },
              { id: 5, lbl: "Pay" },
              { id: 6, lbl: "Enrolled" },
            ]
        ).map((item, idx) => (
          <div
            key={item.lbl}
            className={`rounded-xl px-2 py-2 text-center text-[11px] font-bold ${
              step >= item.id
                ? "bg-violet-600 text-white"
                : "bg-slate-200 dark:bg-slate-800 text-slate-500"
            }`}
          >
            {idx + 1}. {item.lbl}
          </div>
        ))}
      </div>

      {step === 1 && (
        <Card className="p-6 space-y-5">
          <h2 className="text-xl font-bold">Step 1: Select Your Course</h2>
          <div>
            <label className="text-xs font-semibold">Course</label>
            <Select
              value={selectedSlug}
              onChange={(e) => {
                setSelectedSlug(e.target.value);
                loadOptions(e.target.value);
              }}
              className="mt-1"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.title} ({c.duration}) — {formatCurrency(c.fee_amount)}
                </option>
              ))}
            </Select>
          </div>

          {unmetPrereqs.length > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4" />
                Recommended Prerequisites Detected
              </p>
              <p className="text-amber-700 dark:text-amber-300">
                Before taking this track, we recommend completing:{" "}
                {unmetPrereqs.map((p) => p.title).join(", ")}.
              </p>
            </div>
          )}

          {selectedCourse && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 flex items-center justify-between">
              <div>
                <p className="font-bold">{selectedCourse.title}</p>
                <p className="text-xs text-slate-500">
                  {selectedCourse.course_code} • {selectedCourse.duration}
                </p>
              </div>
              <p className="text-xl font-extrabold text-violet-700 dark:text-cyan-400">
                {formatCurrency(selectedCourse.fee_amount)}
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={() => setStep(2)}>
              Continue to Registration Form <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-xl font-bold">Step 2: Student Registration Details</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Allow location access or type your City / State / Pincode to see matching colleges automatically.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={detectingLocation}
              onClick={async () => {
                const loc = await requestLocationAccess({ silent: false });
                if (loc && (loc.city || loc.state)) {
                  toast({
                    type: "success",
                    title: "Location Access Granted",
                    description: `Found ${[loc.city, loc.state].filter(Boolean).join(", ")} — nearby colleges updated below.`,
                  });
                }
              }}
              className="shrink-0"
            >
              {detectingLocation ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5 text-blue-600" />
              )}
              {detectingLocation ? "Detecting Location..." : "Use My Location"}
            </Button>
          </div>

          {(detectedLabel || locationError) && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 border ${
                detectedLabel
                  ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                  : "border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200"
              }`}
            >
              <span className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {detectedLabel
                  ? `Detected Location: ${detectedLabel} — matching colleges are shown below.`
                  : locationError}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {step2Fields.map((f) => {
              const isError = missingFields.has(f.key) && hoveredField !== f.key;
              if (f.key === "collegeName") {
                return (
                  <div
                    key={f.key}
                    ref={collegeBoxRef}
                    className="relative"
                    onMouseEnter={() => {
                      if (missingFields.has(f.key)) setHoveredField(f.key);
                    }}
                    onMouseLeave={() =>
                      setHoveredField((prev) => (prev === f.key ? null : prev))
                    }
                    onBlur={(e) => {
                      if (
                        collegeBoxRef.current &&
                        !collegeBoxRef.current.contains(e.relatedTarget as Node | null)
                      ) {
                        setCollegeDropdownOpen(false);
                      }
                    }}
                  >
                    <label
                      className={`text-xs font-semibold flex items-center justify-between ${
                        isError ? "text-rose-600 dark:text-rose-400" : ""
                      }`}
                    >
                      <span>{f.label}</span>
                      {searchingColleges && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-normal">
                          <Loader2 className="h-3 w-3 animate-spin" /> Finding colleges...
                        </span>
                      )}
                    </label>
                    <Input
                      type="text"
                      autoComplete="off"
                      placeholder="Type college name to search..."
                      value={form.collegeName}
                      aria-invalid={isError || undefined}
                      onFocus={() => {
                        clearMissingField(f.key);
                        setCollegeDropdownOpen(true);
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm({ ...form, collegeName: val });
                        setCollegeDropdownOpen(true);
                        if (val.trim()) clearMissingField(f.key);
                      }}
                      className={`mt-1 transition-colors ${
                        isError
                          ? "border-rose-500 dark:border-rose-500 ring-2 ring-rose-500/25 bg-rose-50/50 dark:bg-rose-950/20"
                          : ""
                      }`}
                    />
                    {collegeDropdownOpen && (matchingColleges.length > 0 || form.collegeName.trim().length > 0) && (
                      <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl">
                        {matchingColleges.map((c) => (
                          <button
                            key={`${c.name}-${c.city}`}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setForm((prev) => ({
                                ...prev,
                                collegeName: c.name,
                                place: prev.place || c.city,
                                state: prev.state || c.state,
                              }));
                              clearMissingField("collegeName");
                              if (c.city) clearMissingField("place");
                              if (c.state) clearMissingField("state");
                              setCollegeDropdownOpen(false);
                            }}
                            className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 last:border-b-0 cursor-pointer"
                          >
                            <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                              <Building2 className="h-3.5 w-3.5 text-[#2F71E3] shrink-0" />
                              <span className="truncate">{c.name}</span>
                            </p>
                            {(c.city || c.state) && (
                              <p className="text-[11px] text-slate-500 pl-5 flex items-center gap-1">
                                <MapPin className="h-3 w-3 shrink-0" />
                                {[c.city, c.state].filter(Boolean).join(", ")}
                              </p>
                            )}
                          </button>
                        ))}
                        {form.collegeName.trim() && (
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => setCollegeDropdownOpen(false)}
                            className="w-full text-left px-3 py-2 text-[11px] font-semibold text-[#2F71E3] bg-slate-50 dark:bg-slate-950/60 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Use &ldquo;{form.collegeName.trim()}&rdquo;
                          </button>
                        )}
                      </div>
                    )}
                    {isError && (
                      <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 mt-1">
                        Required field
                      </p>
                    )}
                  </div>
                );
              }

              return (
                <div
                  key={f.key}
                  onMouseEnter={() => {
                    if (missingFields.has(f.key)) setHoveredField(f.key);
                  }}
                  onMouseLeave={() =>
                    setHoveredField((prev) => (prev === f.key ? null : prev))
                  }
                >
                  <label
                    className={`text-xs font-semibold ${
                      isError ? "text-rose-600 dark:text-rose-400" : ""
                    }`}
                  >
                    {f.label}
                  </label>
                  <Input
                    type={f.type || "text"}
                    list={f.key === "state" ? "india-states-datalist" : undefined}
                    value={form[f.key]}
                    aria-invalid={isError || undefined}
                    onFocus={() => clearMissingField(f.key)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm({ ...form, [f.key]: val });
                      if (val.trim()) clearMissingField(f.key);
                      if (f.key === "pincode" && val.replace(/\D/g, "").length === 6) {
                        void lookupPincode(val);
                      }
                    }}
                    className={`mt-1 transition-colors ${
                      isError
                        ? "border-rose-500 dark:border-rose-500 ring-2 ring-rose-500/25 bg-rose-50/50 dark:bg-rose-950/20"
                        : ""
                    }`}
                  />
                  {f.key === "state" && (
                    <datalist id="india-states-datalist">
                      {INDIA_STATES.map((st) => (
                        <option key={st} value={st} />
                      ))}
                    </datalist>
                  )}
                  {isError && (
                    <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 mt-1">
                      Required field
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {(form.place.trim() || form.state.trim() || coords) && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                  <Building2 className="h-3.5 w-3.5 text-[#2F71E3]" />
                  Colleges near {[form.place.trim(), form.state.trim()].filter(Boolean).join(", ") || "your location"}
                  {searchingColleges && <Loader2 className="h-3 w-3 animate-spin text-slate-400" />}
                </p>
                <span className="text-[11px] text-slate-500">
                  Click any college to select
                </span>
              </div>
              {matchingColleges.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {searchingColleges
                    ? "Searching colleges near this location..."
                    : "No pre-listed match for this area yet — type your College Name above directly."}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {matchingColleges.map((c) => {
                    const selected = form.collegeName === c.name;
                    return (
                      <button
                        key={`nearby-${c.name}-${c.city}`}
                        type="button"
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            collegeName: c.name,
                            place: prev.place || c.city,
                            state: prev.state || c.state,
                          }));
                          clearMissingField("collegeName");
                          if (c.city) clearMissingField("place");
                          if (c.state) clearMissingField("state");
                          setCollegeDropdownOpen(false);
                        }}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium border text-left transition-colors cursor-pointer ${
                          selected
                            ? "border-[#2F71E3] bg-blue-50 dark:bg-blue-950/50 text-[#2F71E3] dark:text-blue-200 font-bold"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#2F71E3]/60"
                        }`}
                      >
                        <span>{c.name}</span>
                        {c.city && (
                          <span className="ml-1 text-[10px] text-slate-400">
                            ({c.city})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button
              onClick={() => {
                const missing = step2Fields
                  .filter((f) => f.required && !form[f.key].trim())
                  .map((f) => f.key);
                if (missing.length > 0) {
                  setMissingFields(new Set(missing));
                  toast({
                    type: "error",
                    title: "Required fields missing",
                    description: "Please fill all highlighted red (*) fields.",
                  });
                  return;
                }
                setMissingFields(new Set());
                setStep(3);
              }}
            >
              Choose Mentor <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card className="p-6 space-y-5">
          <div>
            <h2 className="text-xl font-bold">Step 3: Select Your Preferred Mentor</h2>
            <p className="text-xs text-slate-500 mt-1">
              Final mentor assignment is confirmed by Admin based on capacity.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mentors.map((m) => {
              const chosen = form.preferredMentorId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setForm({ ...form, preferredMentorId: m.id })}
                  className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                    chosen
                      ? "border-violet-600 bg-violet-50/70 dark:bg-violet-950/40 ring-2 ring-violet-500"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={m.photo_url || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(m.display_name)}`}
                      alt={m.display_name}
                      className="h-12 w-12 rounded-xl object-cover"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="font-bold text-sm">{m.display_name}</p>
                        <Badge variant={m.availability_status === "available" ? "success" : "warning"}>
                          {m.availability_status}
                        </Badge>
                      </div>
                      <p className="text-xs text-violet-700 dark:text-cyan-400">
                        {m.qualification} • {m.experience_years} yrs
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
                    {m.specialization}
                  </p>
                </button>
              );
            })}
          </div>
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button onClick={() => setStep(4)}>
              Review & Confirm <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {step === 4 && (
        <Card className="p-6 space-y-5">
          <h2 className="text-xl font-bold">Step 4: Verify Registration Summary</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
              <dt className="text-xs text-slate-500">Student</dt>
              <dd className="font-bold">{form.fullName} ({form.gmail})</dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
              <dt className="text-xs text-slate-500">College & Roll No</dt>
              <dd className="font-bold">{form.collegeName} — {form.rollNumber}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
              <dt className="text-xs text-slate-500">Course Selected</dt>
              <dd className="font-bold">{selectedCourse?.title}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
              <dt className="text-xs text-slate-500">Preferred Mentor</dt>
              <dd className="font-bold flex items-center gap-1.5">
                <UserCheck className="h-4 w-4 text-cyan-500" />
                {selectedMentor?.display_name || "Auto-assign by Admin"}
              </dd>
            </div>
          </dl>
          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-4">
            <div>
              <p className="text-xs text-slate-500">Payable Total</p>
              <p className="text-2xl font-extrabold">
                {formatCurrency(selectedCourse?.fee_amount || 0)}
              </p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(3)}>
                Back
              </Button>
              <Button onClick={handleCreateOrder} disabled={busy} size="lg">
                {busy
                  ? isFreeCourse
                    ? "Enrolling..."
                    : "Creating Order..."
                  : isFreeCourse
                    ? "Confirm Free Enrollment →"
                    : "Proceed to Payment →"}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {step === 5 && orderInfo && (
        <Card className="p-6 space-y-5 border-violet-300 dark:border-violet-800">
          <div className="flex items-center justify-between">
            <div>
              <Badge variant={orderInfo.mode === "razorpay" ? "success" : "cyan"}>
                {orderInfo.mode === "razorpay"
                  ? "Razorpay Live Checkout"
                  : "Local Test Checkout Mode (HMAC Verified)"}
              </Badge>
              <h2 className="text-xl font-bold mt-2">Step 5: Complete Payment</h2>
              <p className="text-xs font-mono text-slate-500 mt-0.5">
                Order: {orderInfo.orderId} • Receipt: {orderInfo.receipt}
              </p>
            </div>
            <p className="text-2xl font-extrabold">
              {formatCurrency(orderInfo.amountInr)}
            </p>
          </div>

          {orderInfo.mode === "razorpay" ? (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-900 dark:text-emerald-200">
              Razorpay Secure Checkout is active — clicking below opens Razorpay for UPI (Google Pay, PhonePe, Paytm), Debit/Credit Cards, and Netbanking, with HMAC-SHA256 verification before enrollment activates.
            </div>
          ) : (
            <div className="rounded-xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 p-3 text-xs text-cyan-900 dark:text-cyan-200">
              Razorpay API keys are not set in <code>.env.local</code>, so checkout is running in transparent Local Test Mode with real backend HMAC-SHA256 signature verification. Add <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> for live Razorpay charges.
            </div>
          )}

          <div>
            <p className="text-xs font-semibold mb-2">Choose Payment Method</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { id: "upi_gpay", label: "Google Pay / UPI", icon: <Smartphone className="h-4 w-4" /> },
                { id: "upi_phonepe", label: "PhonePe", icon: <Smartphone className="h-4 w-4" /> },
                { id: "upi_paytm", label: "Paytm UPI", icon: <Smartphone className="h-4 w-4" /> },
                { id: "card", label: "Debit / Credit Card", icon: <CreditCard className="h-4 w-4" /> },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold cursor-pointer ${
                    paymentMethod === m.id
                      ? "border-violet-600 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-cyan-300"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              size="lg"
              disabled={busy}
              onClick={() => handleVerifyPayment("paid")}
              className="flex-1"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy ? "Verifying..." : `Pay ${formatCurrency(orderInfo.amountInr)} & Verify`}
            </Button>
            {orderInfo.mode === "test_mode" && (
              <>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleVerifyPayment("pending")}
                >
                  Test Pending State
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => handleVerifyPayment("failed")}
                >
                  Test Failed Payment
                </Button>
              </>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            Security guarantee: Grindit Up never stores card numbers or CVV, and course access activates only after backend cryptographic verification.
          </p>
        </Card>
      )}

      {step === 6 && verifiedReceipt && (
        <Card className="p-8 text-center space-y-5">
          <CheckCircle2 className="h-14 w-14 text-emerald-500 mx-auto" />
          <Badge variant="success">Verified Enrollment Active</Badge>
          <h2 className="text-2xl font-extrabold">
            Welcome to {selectedCourse?.title}!
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Receipt <code className="font-mono font-bold">{verifiedReceipt.receiptNumber}</code>{" "}
            • Transaction <code className="font-mono font-bold">{verifiedReceipt.transactionRef}</code>
          </p>
          <p className="text-xs text-brand-primary font-semibold">
            Taking you to your course modules &amp; submodules now...
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {verifiedReceipt.whatsappGroupLink && (
              <a
                href={verifiedReceipt.whatsappGroupLink}
                target="_blank"
                rel="noreferrer"
              >
                <Button
                  size="lg"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  Join Course WhatsApp Group
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </a>
            )}
            <Link href={`/student/courses/${verifiedReceipt.courseSlug}`}>
              <Button variant="primary" size="lg">
                Start Learning Now →
              </Button>
            </Link>
            <Link href="/student">
              <Button variant="outline" size="lg">
                Go to Student Dashboard
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}

export default function RegistrationPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1">
        <Suspense fallback={<LoadingState label="Loading registration..." />}>
          <RegistrationWizard />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
