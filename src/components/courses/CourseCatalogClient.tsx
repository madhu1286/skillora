"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  CourseCard,
  type PublicCourseCardData,
} from "@/components/courses/CourseCard";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";

export function CourseCatalogClient({
  courses,
}: {
  courses: PublicCourseCardData[];
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    courses.forEach((c) => {
      if (c.category_name) set.add(c.category_name);
    });
    return Array.from(set);
  }, [courses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      const catOk = category === "All" || c.category_name === category;
      const qOk =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.skills_covered.some((s) => s.toLowerCase().includes(q));
      return catOk && qOk;
    });
  }, [courses, search, category]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
        <div className="relative max-w-md w-full">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses, skills (React, Python, Java)..."
            className="pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                category === cat
                  ? "bg-violet-600 text-white"
                  : "bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching courses found"
          description="Try clearing your search filter or exploring another skill track."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}
    </div>
  );
}
