"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  LogOut,
  Menu,
  Moon,
  Palette,
  Pencil,
  Sun,
  UserCog,
  X,
} from "lucide-react";
import { GrinditUpLogo } from "@/components/brand/GrinditUpLogo";
import { Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ImageUploader } from "@/components/ui/image-uploader";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useTheme } from "@/components/ui/theme-provider";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types";

export interface PortalNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
}

export function PortalShell({
  user,
  portalLabel,
  navItems,
  activeTab,
  onTabChange,
  unreadNotifications = 0,
  children,
}: {
  user: SessionUser;
  portalLabel: string;
  navItems: PortalNavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  unreadNotifications?: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { theme, toggleTheme, setStudioOpen } = useTheme();
  const { toast } = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Profile dropdown & modal state
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentUser, setCurrentUser] = useState<SessionUser>(user);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [profileForm, setProfileForm] = useState({
    fullName: user.full_name,
    phone: user.phone || "",
    avatarUrl: user.avatar_url || "",
    twoFactorResetEnabled: user.two_factor_reset_enabled ?? true,
    collegeName: "",
    rollNumber: "",
    place: "",
    state: "",
    pincode: "",
    academicYear: "",
    currentSemester: "",
    headline: "",
    bio: "",
    linkedinUrl: "",
    githubUrl: "",
    qualification: "",
    experienceYears: "0",
    specialization: "",
    department: "",
    title: "",
    availabilityStatus: "available",
  });

  useEffect(() => {
    setCurrentUser(user);
  }, [user]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const openEditProfile = async () => {
    setMenuOpen(false);
    setEditOpen(true);
    try {
      const res = await fetch("/api/auth/profile");
      const data = await res.json();
      if (res.ok && data.user) {
        const u = data.user as SessionUser;
        const ex = data.extra || {};
        setProfileForm({
          fullName: u.full_name || "",
          phone: u.phone || "",
          avatarUrl: u.avatar_url || "",
          twoFactorResetEnabled: u.two_factor_reset_enabled ?? true,
          collegeName: ex.college_name || "",
          rollNumber: ex.roll_number || "",
          place: ex.place || "",
          state: ex.state || "",
          pincode: ex.pincode || "",
          academicYear: ex.academic_year || "",
          currentSemester: ex.current_semester || "",
          headline: ex.headline || "",
          bio: ex.bio || "",
          linkedinUrl: ex.linkedin_url || "",
          githubUrl: ex.github_url || "",
          qualification: ex.qualification || "",
          experienceYears: String(ex.experience_years ?? 0),
          specialization: ex.specialization || "",
          department: ex.department || "",
          title: ex.title || "",
          availabilityStatus: ex.availability_status || "available",
        });
      }
    } catch {
      // Keep basic fields prefilled from currentUser
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profileForm,
          experienceYears: Number(profileForm.experienceYears || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Update failed");
      if (json.user) setCurrentUser(json.user);
      toast({
        type: "success",
        title: "Profile Updated",
        description: "Your details have been saved.",
      });
      setEditOpen(false);
      router.refresh();
    } catch (err) {
      toast({
        type: "error",
        title: "Save Failed",
        description: err instanceof Error ? err.message : "Could not save profile",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.dispatchEvent(new Event("grindit-up-auth-changed"));
    router.replace("/login");
  };

  const avatarSrc =
    currentUser.avatar_url ||
    `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(currentUser.full_name)}`;

  return (
    <div className="min-h-screen flex bg-transparent text-[var(--foreground)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col border-r border-[var(--border)] bg-[var(--card)]/90 backdrop-blur-md transition-all duration-200 shrink-0",
          collapsed ? "w-20" : "w-68"
        )}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800">
          {collapsed ? (
            <Link href="/" title="GRiNDiT UP">
              <img
                src="/brand/logo-circle-arrow-emblem.png"
                alt="GRiNDiT UP"
                className="h-8 w-8 object-contain"
              />
            </Link>
          ) : (
            <Link href="/">
              <GrinditUpLogo size="sm" />
            </Link>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="px-3 py-3">
          {!collapsed && (
            <Badge variant="purple" className="mb-3 w-full justify-center py-1">
              {portalLabel}
            </Badge>
          )}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={cn(
                    "w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0">{item.icon}</span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.badge !== undefined && Number(item.badge) > 0 && (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-bold",
                        active
                          ? "bg-white/20 text-white"
                          : "bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto border-t border-slate-200 dark:border-slate-800 p-3 space-y-2">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Public Website</span>}
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 bg-white dark:bg-slate-900 p-4 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <GrinditUpLogo size="sm" />
              <button onClick={() => setMobileOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1 flex-1 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    onTabChange(item.id);
                    setMobileOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                    activeTab === item.id
                      ? "bg-violet-600 text-white"
                      : "text-slate-700 dark:text-slate-200"
                  )}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <button
              onClick={handleLogout}
              className="mt-4 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-[var(--border)] bg-[var(--card)]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight">
                {portalLabel}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
                Signed in as {currentUser.full_name} ({currentUser.email})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => {
                const notifItem = navItems.find((i) => i.id === "notifications");
                if (notifItem) onTabChange("notifications");
              }}
              className="relative rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full bg-cyan-500 px-1 text-[10px] font-bold text-slate-950 flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {currentUser.role === "admin" && (
              <>
                <button
                  onClick={() => setStudioOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Open theme and font customizer"
                  title="Admin: Customize site theme & font"
                >
                  <Palette className="h-4 w-4 text-[var(--primary)]" />
                  <span className="hidden md:inline">Themes &amp; Font</span>
                </button>

                <button
                  onClick={toggleTheme}
                  className="rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Toggle site Light/Dark mode"
                  title="Admin: Toggle site Light/Dark mode"
                >
                  {theme === "dark" ? (
                    <Sun className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>
              </>
            )}

            {/* User Profile Pill Dropdown (Edit Details + Logout across all roles) */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 hover:border-violet-400 dark:hover:border-cyan-500 pl-1.5 pr-3 py-1 transition-colors cursor-pointer bg-white dark:bg-slate-900"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <img
                  src={avatarSrc}
                  alt={currentUser.full_name}
                  className="h-7 w-7 rounded-full object-cover"
                />
                <span className="text-xs font-semibold hidden sm:inline">
                  {currentUser.full_name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-2 z-50"
                >
                  <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold truncate">
                        {currentUser.full_name}
                      </p>
                      <Badge variant="purple" className="text-[10px] uppercase">
                        {currentUser.role}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {currentUser.email}
                    </p>
                    {currentUser.phone && (
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {currentUser.phone}
                      </p>
                    )}
                  </div>

                  <div className="py-1.5 space-y-1">
                    {currentUser.role === "student" && (
                      <button
                        type="button"
                        onClick={() => {
                          if (navItems.some((i) => i.id === "courses")) {
                            onTabChange("courses");
                          } else {
                            router.push("/student");
                          }
                          setMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-[#2F71E3] dark:text-cyan-400" />
                        My Courses
                      </button>
                    )}

                    {(currentUser.role === "faculty" || currentUser.role === "staff") && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            router.push("/mentor");
                            setMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-[#2F71E3] dark:text-cyan-400" />
                          Mentor Portal (Track Learners)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            router.push("/faculty");
                            setMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-violet-600 dark:text-cyan-400" />
                          Faculty Portal (Courses &amp; Internships)
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={openEditProfile}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5 text-violet-600 dark:text-cyan-400" />
                      Edit Profile & Details
                    </button>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Logout / Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Edit Profile & Details Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <UserCog className="h-5 w-5 text-violet-600 dark:text-cyan-400" />
                <div>
                  <h3 className="text-lg font-bold">Edit Your Profile</h3>
                  <p className="text-xs text-slate-500">
                    Role: <span className="uppercase font-semibold">{currentUser.role}</span> • {currentUser.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={saveProfile} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold">Full Name *</label>
                  <Input
                    required
                    value={profileForm.fullName}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, fullName: e.target.value })
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Phone Number</label>
                  <Input
                    placeholder="+91 98765 43210"
                    value={profileForm.phone}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, phone: e.target.value })
                    }
                    className="mt-1"
                  />
                </div>
              </div>

              <ImageUploader
                label="Profile Picture"
                value={profileForm.avatarUrl}
                onChange={(url) => setProfileForm({ ...profileForm, avatarUrl: url })}
                fallbackSeed={profileForm.fullName || currentUser.full_name}
                rounded="full"
              />

              <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs cursor-pointer">
                <div>
                  <span className="font-bold block">2-Step Verification on Password Reset</span>
                  <span className="text-slate-500">Require Gmail or Phone OTP when resetting password (ON by default)</span>
                </div>
                <input
                  type="checkbox"
                  checked={profileForm.twoFactorResetEnabled}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      twoFactorResetEnabled: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-violet-600"
                />
              </label>

              {currentUser.role === "student" && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Student Academic & Portfolio Details
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      placeholder="College Name"
                      value={profileForm.collegeName}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, collegeName: e.target.value })
                      }
                    />
                    <Input
                      placeholder="Roll / Reg Number"
                      value={profileForm.rollNumber}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, rollNumber: e.target.value })
                      }
                    />
                    <Input
                      placeholder="City / Place"
                      value={profileForm.place}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, place: e.target.value })
                      }
                    />
                    <Input
                      placeholder="State"
                      value={profileForm.state}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, state: e.target.value })
                      }
                    />
                    <Input
                      placeholder="Pincode"
                      value={profileForm.pincode}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, pincode: e.target.value })
                      }
                    />
                    <Input
                      placeholder="Current Semester"
                      value={profileForm.currentSemester}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, currentSemester: e.target.value })
                      }
                    />
                  </div>
                  <Input
                    placeholder="Profile Headline"
                    value={profileForm.headline}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, headline: e.target.value })
                    }
                  />
                  <Textarea
                    placeholder="Short bio..."
                    value={profileForm.bio}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, bio: e.target.value })
                    }
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      placeholder="LinkedIn URL"
                      value={profileForm.linkedinUrl}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, linkedinUrl: e.target.value })
                      }
                    />
                    <Input
                      placeholder="GitHub URL"
                      value={profileForm.githubUrl}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, githubUrl: e.target.value })
                      }
                    />
                  </div>
                </div>
              )}

              {(currentUser.role === "faculty" ||
                currentUser.role === "mentor" ||
                currentUser.role === "staff") && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-bold uppercase text-slate-500">
                    {currentUser.role === "mentor"
                      ? "Mentor Profile & Availability"
                      : "Faculty / Instructor Credentials"}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentUser.role === "staff" && (
                      <Input
                        placeholder="Title (e.g. Principal Instructor)"
                        value={profileForm.title}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, title: e.target.value })
                        }
                      />
                    )}
                    <Input
                      placeholder="Qualification"
                      value={profileForm.qualification}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, qualification: e.target.value })
                      }
                    />
                    <Input
                      placeholder="Specialization"
                      value={profileForm.specialization}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, specialization: e.target.value })
                      }
                    />
                    <Input
                      placeholder="Department"
                      value={profileForm.department}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, department: e.target.value })
                      }
                    />
                    <Input
                      type="number"
                      placeholder="Experience (Years)"
                      value={profileForm.experienceYears}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, experienceYears: e.target.value })
                      }
                    />
                    {currentUser.role === "mentor" && (
                      <Select
                        value={profileForm.availabilityStatus}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            availabilityStatus: e.target.value,
                          })
                        }
                      >
                        <option value="available">Available</option>
                        <option value="limited">Limited</option>
                        <option value="unavailable">Unavailable</option>
                      </Select>
                    )}
                  </div>
                  <Textarea
                    placeholder="Professional bio..."
                    value={profileForm.bio}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, bio: e.target.value })
                    }
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={savingProfile}>
                  {savingProfile ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
