import React from "react";
import Link from "next/link";
import { Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { GrinditUpLogo } from "@/components/brand/GrinditUpLogo";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <GrinditUpLogo inverted showTagline size="md" />
            <p className="text-sm text-slate-400 leading-relaxed">
              Empowering students with industry-relevant skills, practical internships,
              expert mentorship, and QR-verified digital certifications.
            </p>
            <div className="flex gap-3 text-xs">
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-slate-900 px-3 py-1.5 hover:bg-slate-800 text-slate-300"
              >
                LinkedIn
              </a>
              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-slate-900 px-3 py-1.5 hover:bg-slate-800 text-slate-300"
              >
                GitHub
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-slate-900 px-3 py-1.5 hover:bg-slate-800 text-slate-300"
              >
                YouTube
              </a>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Programs
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/about" className="hover:text-cyan-400">About Grindit Up</Link></li>
              <li><Link href="/courses" className="hover:text-cyan-400">All Courses</Link></li>
              <li><Link href="/internships" className="hover:text-cyan-400">Internships</Link></li>
              <li><Link href="/workshops" className="hover:text-cyan-400">Live Workshops</Link></li>
              <li><Link href="/mentors" className="hover:text-cyan-400">Expert Mentors</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Governance & Trust
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/verify" className="inline-flex items-center gap-1.5 text-cyan-400 hover:underline">
                  <ShieldCheck className="h-4 w-4" />
                  Certificate Verification
                </Link>
              </li>
              <li><Link href="/privacy-policy" className="hover:text-cyan-400">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-cyan-400">Terms & Conditions</Link></li>
              <li><Link href="/refund-policy" className="hover:text-cyan-400">Refund Policy</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Contact Grindit Up
            </h4>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>Indiranagar Tech Hub, 100 Feet Rd, Bengaluru 560038</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-cyan-400 shrink-0" />
                <span>admissions@grinditup.edu</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-cyan-400 shrink-0" />
                <span>+91 80 4123 9000</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Grindit Up EdTech Pvt. Ltd. All rights reserved.</p>
          <p>Learn Skills. Build Careers. Shape Your Future.</p>
        </div>
      </div>
    </footer>
  );
}
