"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { GrinditUpLogo } from "@/components/brand/GrinditUpLogo";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/ui/theme-provider";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types";

const navItems = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Courses", href: "/courses" },
  { label: "Internships", href: "/internships" },
  { label: "Workshops", href: "/workshops" },
  { label: "College Workshop", href: "/college-workshop" },
  { label: "Mentors", href: "/mentors" },
  { label: "Achievements", href: "/#achievements" },
  { label: "Contact", href: "/contact" },
];

const ROLE_PORTAL_LABELS: Record<string, string> = {
  admin: "Admin Portal",
  student: "Student Portal",
  faculty: "Faculty Portal",
  mentor: "Mentor Portal",
  staff: "Staff Portal",
};

let cachedNavUser: SessionUser | null | undefined = undefined;

export function PublicNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { mode, setMode } = useTheme();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(
    cachedNavUser === undefined ? null : cachedNavUser
  );
  const [authChecked, setAuthChecked] = useState(cachedNavUser !== undefined);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const loadSession = (force = false) => {
      if (!force && cachedNavUser !== undefined) {
        setUser(cachedNavUser);
        setAuthChecked(true);
        return;
      }
      fetch("/api/auth/me", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active) return;
          cachedNavUser = data?.user ?? null;
          setUser(cachedNavUser ?? null);
          setAuthChecked(true);
        })
        .catch(() => {
          if (!active) return;
          setUser(null);
          setAuthChecked(true);
        });
    };

    loadSession(cachedNavUser === undefined);

    const onAuthChanged = () => {
      cachedNavUser = undefined;
      loadSession(true);
    };
    window.addEventListener("grindit-up-auth-changed", onAuthChanged);
    return () => {
      active = false;
      window.removeEventListener("grindit-up-auth-changed", onAuthChanged);
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    setOpen(false);
    cachedNavUser = null;
    setUser(null);
    await fetch("/api/auth/logout", { method: "POST" });
    window.dispatchEvent(new Event("grindit-up-auth-changed"));
  };

  const portalHref = user ? `/${user.role}` : "/login";
  const portalLabel = user ? ROLE_PORTAL_LABELS[user.role] || "Dashboard" : "Dashboard";
  const avatarSrc =
    user?.avatar_url ||
    (user
      ? `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(user.full_name)}`
      : "");

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--card)]/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0">
          <GrinditUpLogo size="sm" />
        </Link>

        <nav className="hidden xl:flex items-center gap-0.5">
          {navItems.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href.split("#")[0]) &&
                  !item.href.includes("#");
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "rounded-lg px-1.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors",
                  active
                    ? "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-cyan-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            role="group"
            aria-label="Theme switcher"
            className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--muted)] p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setMode("light")}
              aria-label="Light theme"
              aria-pressed={mode === "light"}
              title="Light theme"
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer",
                mode === "light"
                  ? "bg-white text-amber-500 shadow-xs"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              )}
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMode("dark")}
              aria-label="Dark theme"
              aria-pressed={mode === "dark"}
              title="Dark theme"
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer",
                mode === "dark"
                  ? "bg-slate-900 text-cyan-300 shadow-xs"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              )}
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>

          <Link
            href="/verify"
            className="hidden md:inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/50 hover:bg-cyan-100"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            Verify ID
          </Link>

          {user ? (
            <div className="hidden sm:flex items-center gap-2 shrink-0" ref={menuRef}>
              <Link href={portalHref} className="shrink-0">
                <Button variant="primary" size="sm" className="whitespace-nowrap">
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                  {portalLabel}
                </Button>
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)] pl-1.5 pr-2.5 py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                >
                  <img
                    src={avatarSrc}
                    alt={user.full_name}
                    className="h-6 w-6 rounded-full object-cover shrink-0"
                  />
                  <span className="text-xs font-semibold max-w-[96px] truncate">
                    {user.full_name}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--card-foreground)] shadow-xl py-2 z-50"
                  >
                    <div className="px-4 py-2 border-b border-[var(--border)]">
                      <p className="text-xs font-bold truncate">{user.full_name}</p>
                      <p className="text-[11px] opacity-70 truncate">{user.email}</p>
                      <span className="inline-block mt-1 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-800 dark:text-cyan-300 px-2 py-0.5 text-[10px] font-bold uppercase">
                        {user.role}
                      </span>
                    </div>
                    <Link
                      href={portalHref}
                      onClick={() => setUserMenuOpen(false)}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium hover:bg-[var(--muted)]"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5 text-[var(--primary)]" />
                      Open {portalLabel}
                    </Link>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <Link href="/login">
                <Button variant="outline" size="sm" className="whitespace-nowrap">
                  Login
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="primary" size="sm" className="whitespace-nowrap">
                  Register
                </Button>
              </Link>
            </div>
          )}

          <button
            className="xl:hidden rounded-xl p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="xl:hidden border-t border-[var(--border)] bg-[var(--card)] px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-medium hover:bg-[var(--muted)]"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/verify"
            onClick={() => setOpen(false)}
            className="block rounded-xl px-3 py-2 text-sm font-medium text-cyan-600 dark:text-cyan-400"
          >
            Certificate Verification
          </Link>
          {user ? (
            <div className="flex gap-2 pt-2">
              <Link href={portalHref} className="flex-1" onClick={() => setOpen(false)}>
                <Button variant="primary" className="w-full">
                  <LayoutDashboard className="h-4 w-4" />
                  {portalLabel}
                </Button>
              </Link>
              <Button variant="outline" className="text-rose-600" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </div>
          ) : (
            <div className="flex gap-2 pt-2">
              <Link href="/login" className="flex-1" onClick={() => setOpen(false)}>
                <Button variant="outline" className="w-full">
                  Login
                </Button>
              </Link>
              <Link href="/register" className="flex-1" onClick={() => setOpen(false)}>
                <Button variant="primary" className="w-full">
                  Register
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
