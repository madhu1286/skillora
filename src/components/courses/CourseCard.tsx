"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock, ShieldCheck, Sparkles } from "lucide-react";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useClientSession } from "@/lib/auth/client-session";
import { formatCurrency } from "@/lib/utils";

export interface PublicCourseCardData {
  id: string;
  course_code: string;
  title: string;
  slug: string;
  description: string;
  category_name?: string | null;
  image_url: string | null;
  duration: string;
  course_type: string;
  fee_amount: string | number;
  skills_covered: string[];
  instructor_name?: string | null;
  camera_verification_required?: boolean;
}

export function CourseCard({
  course,
  enrolled,
}: {
  course: PublicCourseCardData;
  enrolled?: boolean;
}) {
  const { enrolledCourseIds } = useClientSession();
  const isEnrolled = enrolled ?? enrolledCourseIds.includes(course.id);
  const skills = Array.isArray(course.skills_covered)
    ? course.skills_covered
    : [];
  const typeLabel = course.course_type.replace("_", " ").toUpperCase();

  return (
    <Card className="group overflow-hidden flex flex-col hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border-slate-200 dark:border-slate-800">
      <div className="relative h-44 w-full overflow-hidden bg-slate-900">
        <img
          src={
            course.image_url ||
            "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80"
          }
          alt={course.title}
          className="h-full w-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
        <div className="absolute top-3 left-3 flex gap-2">
          <Badge variant="cyan">{typeLabel}</Badge>
          {course.category_name && (
            <Badge className="bg-slate-950/75 text-white border border-white/15">
              {course.category_name}
            </Badge>
          )}
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-slate-200">
          <span className="inline-flex items-center gap-1 font-medium">
            <Clock className="h-3.5 w-3.5 text-cyan-400" />
            {course.duration}
          </span>
          <span className="font-mono text-[11px] bg-white/15 px-2 py-0.5 rounded">
            {course.course_code}
          </span>
        </div>
      </div>

      <CardContent className="p-5 flex-1 flex flex-col">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-violet-700 dark:group-hover:text-cyan-400 transition-colors">
          {course.title}
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 line-clamp-2 flex-1">
          {course.description}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {skills.slice(0, 4).map((skill) => (
            <span
              key={skill}
              className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-300"
            >
              {skill}
            </span>
          ))}
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              Program Fee
            </p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white">
              {formatCurrency(course.fee_amount)}
            </p>
          </div>
          {course.camera_verification_required ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-700 dark:text-violet-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Proctored Cert
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-700 dark:text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              Verified Cert
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link href={`/courses/${course.slug}`}>
            <Button variant="outline" size="sm" className="w-full">
              View Details
            </Button>
          </Link>
          {isEnrolled ? (
            <Link href={`/student/courses/${course.slug}`}>
              <Button variant="cyan" size="sm" className="w-full">
                <BookOpen className="h-3.5 w-3.5" />
                Start Learning
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          ) : (
            <Link href={`/registration?course=${course.slug}`}>
              <Button variant="primary" size="sm" className="w-full">
                Enroll Now
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
