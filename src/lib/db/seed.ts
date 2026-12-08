import bcrypt from "bcryptjs";
import { renderCertificatePdfBuffer, saveCertificatePdf } from "@/lib/certificates/generator";
import { getAppUrl } from "@/lib/utils";

interface SeedDriver {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<{ rows: T[]; rowCount: number }>;
}

export async function seedDatabaseIfEmpty(driver: SeedDriver): Promise<void> {
  const existing = await driver.query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM users`
  );
  if (parseInt(existing.rows[0]?.cnt || "0", 10) > 0) {
    return;
  }

  // In automated integration tests, populate the full demo dataset
  if (process.env.GRINDIT_UP_TEST_DB === "memory") {
    await seedFullDemoDataset(driver);
    return;
  }

  // Clean production baseline: 2 Admins (jai & pavan), categories, and Homepage CMS.
  // All metrics (students, faculty, staff, courses, internships, workshops, revenue) start at 0.
  const demoPassHash = await bcrypt.hash("GrinditUp@2026", 10);
  const adminRes = await driver.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
     VALUES ('jaideepsaivamsimadhumohan@gmail.com', $1, 'jai', 'admin', 'active', TRUE, '+91 98765 00001', 'https://api.dicebear.com/9.x/initials/svg?seed=jai&backgroundColor=1e1b4b')
     RETURNING id`,
    [demoPassHash]
  );
  const adminId = adminRes.rows[0].id;

  await driver.query(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
     VALUES ('navaranpms@gmail.com', $1, 'pavan', 'admin', 'active', TRUE, '+91 98765 00004', 'https://api.dicebear.com/9.x/initials/svg?seed=pavan&backgroundColor=4c1d95')`,
    [demoPassHash]
  );

  await driver.query(
    `INSERT INTO course_categories (name, slug, description, icon)
     VALUES
       ('Web Development', 'web-development', 'Frontend, backend, and full-stack web engineering', 'Code2'),
       ('Data Science & AI', 'data-science-ai', 'Python, Machine Learning, and Applied AI', 'BrainCircuit'),
       ('Enterprise Backend', 'enterprise-backend', 'Java, Spring Boot, Microservices, and Cloud', 'Server')
     ON CONFLICT (slug) DO NOTHING`
  );

  await seedHomepageCms(driver, adminId);
}

async function seedHomepageCms(driver: SeedDriver, adminId: string): Promise<void> {
  const homepageSections: Array<{ key: string; content: unknown }> = [
    {
      key: "brand",
      content: {
        name: "GRINDIT UP",
        tagline: "Learn Skills. Build Careers. Shape Your Future.",
        heroHeadline: "Unlock Your Potential with Grindit Up",
        heroDescription:
          "Learn industry-ready skills, gain real-world experience through internships, connect with expert mentors and build your future.",
        announcementBanner: "Welcome to Grindit Up — Admissions & Mentorship Programs Open",
      },
    },
    {
      key: "about",
      content: {
        summary:
          "Grindit Up is an integrated EdTech, internship, and mentorship ecosystem uniting students, industry mentors, instructors, and partner colleges in one accountable learning platform.",
        mission:
          "To empower students with industry-relevant skills, practical knowledge, internships, workshops, professional mentorship and verified digital certifications.",
        vision:
          "To bridge the gap between campus education and high-impact technology careers through verified hands-on mastery.",
        goals: [
          "Deliver structured, outcome-driven skill programs with real evaluations.",
          "Connect every learner with vetted industry mentors and live project sprints.",
          "Issue tamper-evident, QR-verifiable digital credentials trusted by employers.",
        ],
        whyChoose: [
          { title: "75% Mastery Standard", description: "Every main module exam enforces rigorous 75% mastery and attempt tracking." },
          { title: "1:1 Mentor Guidance", description: "Dedicated faculty mentors review assignments, provide feedback, and host 1:1 sessions." },
          { title: "Real Internships & Workshops", description: "Short-term, long-term, online, and project-based internships integrated into your portfolio." },
          { title: "QR-Verified PDF Certificates", description: "Instant PDF certificates with unique IDs and public server-verified QR URLs." },
        ],
      },
    },
    {
      key: "leadership",
      content: [
        { id: "leader-1", roleTitle: "Founder", name: "jai", bio: "Founder & Platform Architect leading Grindit Up's engineering and vision.", imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=jai&backgroundColor=1e1b4b" },
        { id: "leader-2", roleTitle: "Co-Founder", name: "pavan", bio: "Co-Founder overseeing academic partnerships, operations, and mentorship quality.", imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=pavan&backgroundColor=4c1d95" },
        { id: "leader-3", roleTitle: "CEO", name: "Chief Executive Officer", bio: "Configurable via Admin Homepage CMS.", imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=CEO&backgroundColor=0f172a" },
        { id: "leader-4", roleTitle: "Technical Head", name: "Technical Lead", bio: "Configurable via Admin Homepage CMS.", imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Tech+Head&backgroundColor=0e7490" },
        { id: "leader-5", roleTitle: "Academic Head", name: "Academic Director", bio: "Configurable via Admin Homepage CMS.", imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Academic+Head&backgroundColor=6d28d9" },
        { id: "leader-6", roleTitle: "Senior Lecturer", name: "Senior Faculty", bio: "Configurable via Admin Homepage CMS.", imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Senior+Lecturer&backgroundColor=0f766e" },
      ],
    },
    {
      key: "gallery",
      content: [],
    },
    {
      key: "testimonials",
      content: [],
    },
  ];

  for (const sec of homepageSections) {
    await driver.query(
      `INSERT INTO homepage_content (section_key, content, updated_by)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (section_key) DO NOTHING`,
      [sec.key, JSON.stringify(sec.content), adminId]
    );
  }
}

export async function seedFullDemoDataset(driver: SeedDriver): Promise<void> {

  const demoPassHash = await bcrypt.hash("GrinditUp@2026", 10);

  // 1. Seed Users (2 Admins: jai & pavan, Staff, Faculty/Mentors, Students)
  const adminRes = await driver.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
     VALUES ('jaideepsaivamsimadhumohan@gmail.com', $1, 'jai', 'admin', 'active', TRUE, '+91 98765 00001', 'https://api.dicebear.com/9.x/initials/svg?seed=jai&backgroundColor=1e1b4b')
     RETURNING id`,
    [demoPassHash]
  );
  const adminId = adminRes.rows[0].id;

  await driver.query(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
     VALUES ('navaranpms@gmail.com', $1, 'pavan', 'admin', 'active', TRUE, '+91 98765 00004', 'https://api.dicebear.com/9.x/initials/svg?seed=pavan&backgroundColor=4c1d95')`,
    [demoPassHash]
  );

  const staffWebRes = await driver.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
     VALUES ('staff.web@grinditup.edu', $1, 'Vikram Nair', 'staff', 'active', TRUE, '+91 98765 00002', 'https://api.dicebear.com/9.x/initials/svg?seed=Vikram+Nair&backgroundColor=4c1d95')
     RETURNING id`,
    [demoPassHash]
  );
  const staffWebId = staffWebRes.rows[0].id;

  const staffAiRes = await driver.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
     VALUES ('staff.ai@grinditup.edu', $1, 'Dr. Priya Krishnan', 'staff', 'active', TRUE, '+91 98765 00003', 'https://api.dicebear.com/9.x/initials/svg?seed=Priya+Krishnan&backgroundColor=0f766e')
     RETURNING id`,
    [demoPassHash]
  );
  const staffAiId = staffAiRes.rows[0].id;

  await driver.query(
    `INSERT INTO staff_profiles (user_id, title, qualification, experience_years, specialization, bio, department)
     VALUES
       ($1, 'Principal Full Stack Instructor', 'M.Tech CSE, IIT Madras', 11, 'Full Stack Web, Next.js & Distributed Systems', 'Former Principal Architect mentoring 15,000+ engineers in production web engineering.', 'Web Engineering'),
       ($2, 'Lead AI & Data Science Instructor', 'Ph.D. Machine Learning, IISc', 9, 'Python, Data Science, LLMs & MLOps', 'Published AI researcher focused on applied machine learning and industry-grade data pipelines.', 'Artificial Intelligence')`,
    [staffWebId, staffAiId]
  );

  // Dedicated Faculty Users (teach Paid Courses, Internships & Workshops in /faculty)
  const dedicatedFaculty = [
    {
      email: "faculty.arjun@grinditup.edu",
      name: "Dr. Arjun Menon",
      qual: "Ph.D. Computer Science, IIT Bombay",
      exp: 12,
      spec: "Distributed Systems & Full Stack Engineering",
      bio: "Lead paid bootcamp instructor specializing in cloud architecture.",
      dept: "Computer Science",
      seed: "Arjun+Menon",
    },
    {
      email: "faculty.kavya@grinditup.edu",
      name: "Prof. Kavya Reddy",
      qual: "M.Tech AI, IIIT Hyderabad",
      exp: 8,
      spec: "Applied AI & Production ML",
      bio: "Faculty instructor for paid machine learning and internship cohorts.",
      dept: "Artificial Intelligence",
      seed: "Kavya+Reddy",
    },
    {
      email: "faculty.meera@grinditup.edu",
      name: "Dr. Meera Iyer",
      qual: "M.S. Software Systems, BITS Pilani",
      exp: 10,
      spec: "Java Spring Boot & Microservices",
      bio: "Enterprise backend lecturer leading live weekend cohorts.",
      dept: "Software Engineering",
      seed: "Meera+Iyer",
    },
  ];
  const facultyUserIds: string[] = [];
  for (const f of dedicatedFaculty) {
    const fRes = await driver.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
       VALUES ($1, $2, $3, 'faculty', 'active', TRUE, '+91 98765 11000', $4)
       RETURNING id`,
      [
        f.email,
        demoPassHash,
        f.name,
        `https://api.dicebear.com/9.x/initials/svg?seed=${f.seed}&backgroundColor=4c1d95`,
      ]
    );
    const fuid = fRes.rows[0].id;
    facultyUserIds.push(fuid);
    await driver.query(
      `INSERT INTO faculty_profiles (user_id, qualification, experience_years, specialization, bio, department, rating)
       VALUES ($1, $2, $3, $4, $5, $6, 4.90)`,
      [fuid, f.qual, f.exp, f.spec, f.bio, f.dept]
    );
  }

  // Dedicated Mentors (track Free Course learners & module progress in /mentor)
  const mentorUsers = [
    {
      email: "mentor.rohan@grinditup.edu",
      name: "Rohan Deshmukh",
      qual: "M.S. Software Engineering, BITS Pilani",
      exp: 9,
      spec: "Full Stack React, TypeScript & System Design",
      bio: "Ex-Staff Engineer guiding students from fundamentals to production-ready portfolios.",
      dept: "Software Engineering",
      seed: "Rohan+Deshmukh",
    },
    {
      email: "mentor.sneha@grinditup.edu",
      name: "Sneha Kulkarni",
      qual: "B.Tech CSE, NIT Surathkal",
      exp: 7,
      spec: "Java, Spring Boot, Cloud & Microservices",
      bio: "Backend architecture mentor specializing in enterprise APIs, security, and scalability.",
      dept: "Backend & Cloud",
      seed: "Sneha+Kulkarni",
    },
    {
      email: "mentor.kabir@grinditup.edu",
      name: "Kabir Verma",
      qual: "M.Tech Data Science, IIIT Hyderabad",
      exp: 8,
      spec: "Python, Data Science & Machine Learning",
      bio: "Applied ML mentor helping learners master real-world datasets, modeling, and deployment.",
      dept: "Data & AI",
      seed: "Kabir+Verma",
    },
  ];

  const mentorIds: string[] = [];
  const mentorUserIds: string[] = [];
  for (const m of mentorUsers) {
    const uRes = await driver.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
       VALUES ($1, $2, $3, 'mentor', 'active', TRUE, '+91 98765 11100', $4)
       RETURNING id`,
      [
        m.email,
        demoPassHash,
        m.name,
        `https://api.dicebear.com/9.x/initials/svg?seed=${m.seed}&backgroundColor=0f766e`,
      ]
    );
    const uid = uRes.rows[0].id;
    mentorUserIds.push(uid);

    const mRes = await driver.query<{ id: string }>(
      `INSERT INTO mentors (user_id, display_name, photo_url, qualification, experience_years, specialization, bio, availability_status, max_capacity, active_students_count, rating)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'available', 25, 2, 4.90)
       RETURNING id`,
      [
        uid,
        m.name,
        `https://api.dicebear.com/9.x/initials/svg?seed=${m.seed}&backgroundColor=312e81`,
        m.qual,
        m.exp,
        m.spec,
        m.bio,
      ]
    );
    const mid = mRes.rows[0].id;
    mentorIds.push(mid);

    // Availability slots Mon-Fri
    for (const day of [1, 2, 3, 4, 5]) {
      await driver.query(
        `INSERT INTO mentor_availability (mentor_id, day_of_week, start_time, end_time)
         VALUES ($1, $2, '17:00', '20:00')`,
        [mid, day]
      );
    }
  }

  // Students
  const student1Res = await driver.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
     VALUES ('student@grinditup.edu', $1, 'Aarav Sharma', 'student', 'active', TRUE, '+91 98765 22201', 'https://api.dicebear.com/9.x/initials/svg?seed=Aarav+Sharma&backgroundColor=0891b2')
     RETURNING id`,
    [demoPassHash]
  );
  const student1Id = student1Res.rows[0].id;

  const student2Res = await driver.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
     VALUES ('ananya@grinditup.edu', $1, 'Ananya Iyer', 'student', 'active', TRUE, '+91 98765 22202', 'https://api.dicebear.com/9.x/initials/svg?seed=Ananya+Iyer&backgroundColor=7c3aed')
     RETURNING id`,
    [demoPassHash]
  );
  const student2Id = student2Res.rows[0].id;

  await driver.query(
    `INSERT INTO student_profiles (user_id, dob, place, state, pincode, college_name, roll_number, academic_year, current_semester, headline, bio, skill_points, learning_streak, badges)
     VALUES
       ($1, '2004-06-15', 'Bengaluru', 'Karnataka', '560001', 'RV College of Engineering', '1RV22CS042', '2025-2026', '6th Semester', 'Aspiring Full Stack & AI Engineer', 'Building production web apps and exploring cloud-native architectures.', 420, 9, '["Fast Starter", "Quiz Ace", "HTML5 Certified"]'::jsonb),
       ($2, '2004-09-22', 'Chennai', 'Tamil Nadu', '600025', 'Anna University CEG', '2022103088', '2025-2026', '6th Semester', 'Frontend & UI Systems Enthusiast', 'Passionate about accessible web interfaces and TypeScript.', 280, 5, '["Fast Starter"]'::jsonb)`,
    [student1Id, student2Id]
  );

  await driver.query(
    `INSERT INTO student_portfolios (user_id, slug, headline, summary, skills, projects, achievements, is_public)
     VALUES
       ($1, 'aarav-sharma', 'Full Stack Developer & Grindit Up Scholar', 'Engineering student focused on TypeScript, Next.js, PostgreSQL, and scalable systems.', '["HTML5","CSS3","JavaScript","React","Next.js","PostgreSQL"]'::jsonb, '[{"title":"Campus Event Hub","description":"Full-stack campus event & registration portal with QR check-in.","tech":["Next.js","PostgreSQL","Tailwind"]}]'::jsonb, '["Completed HTML5 & Semantic Web Foundations with 94% score","Top 5% in Grindit Up Spring Hackathon"]'::jsonb, TRUE),
       ($2, 'ananya-iyer', 'Frontend & Design Systems Engineer', 'Crafting high-performance responsive web applications.', '["HTML5","CSS3","Tailwind","TypeScript","React"]'::jsonb, '[]'::jsonb, '["Grindit Up Early Achiever Badge"]'::jsonb, TRUE)`,
    [student1Id, student2Id]
  );

  // 2. Course Categories
  const catWeb = (
    await driver.query<{ id: string }>(
      `INSERT INTO course_categories (name, slug, description, icon) VALUES ('Web Development', 'web-development', 'Frontend, backend, and full-stack web engineering', 'Code2') RETURNING id`
    )
  ).rows[0].id;
  const catAi = (
    await driver.query<{ id: string }>(
      `INSERT INTO course_categories (name, slug, description, icon) VALUES ('Data Science & AI', 'data-science-ai', 'Python, Machine Learning, and Applied AI', 'BrainCircuit') RETURNING id`
    )
  ).rows[0].id;
  const catJava = (
    await driver.query<{ id: string }>(
      `INSERT INTO course_categories (name, slug, description, icon) VALUES ('Enterprise Backend', 'enterprise-backend', 'Java, Spring Boot, Microservices, and Cloud', 'Server') RETURNING id`
    )
  ).rows[0].id;

  // 3. Courses (Approved + Published + 1 Pending Approval)
  const insertCourse = async (c: {
    code: string;
    title: string;
    slug: string;
    desc: string;
    catId: string;
    duration: string;
    type: string;
    fee: number;
    skills: string[];
    outcomes: string[];
    instructorId: string;
    status?: string;
    published?: boolean;
    cam?: boolean;
    img: string;
  }) => {
    const res = await driver.query<{ id: string }>(
      `INSERT INTO courses (
        course_code, title, slug, description, category_id, image_url, duration, course_type,
        fee_amount, currency, eligibility, learning_outcomes, skills_covered, instructor_id,
        start_date, end_date, enrollment_deadline, certificate_available, camera_verification_required,
        status, is_published, created_by, approved_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, 'INR', 'Open to students, graduates, and working professionals', $10::jsonb, $11::jsonb, $12,
        '2026-06-01', '2026-09-30', '2026-06-15', TRUE, $13,
        $14, $15, $16, $17
      ) RETURNING id`,
      [
        c.code,
        c.title,
        c.slug,
        c.desc,
        c.catId,
        c.img,
        c.duration,
        c.type,
        c.fee,
        JSON.stringify(c.outcomes),
        JSON.stringify(c.skills),
        c.instructorId,
        c.cam ?? true,
        c.status ?? "approved",
        c.published ?? true,
        c.instructorId,
        c.status === "pending_approval" ? null : adminId,
      ]
    );
    return res.rows[0].id;
  };

  const cHtml = await insertCourse({
    code: "SKL-WEB-101",
    title: "HTML5 & Semantic Web Foundations",
    slug: "html5-semantic-web-foundations",
    desc: "Master modern semantic HTML5, accessibility standards, forms, SEO markup, and web document architecture.",
    catId: catWeb,
    duration: "4 Weeks",
    type: "certification",
    fee: 999,
    skills: ["HTML5", "Accessibility (ARIA)", "SEO Semantics", "Web Forms"],
    outcomes: ["Build accessible semantic pages", "Design validated web forms", "Structure multi-page sites"],
    instructorId: staffWebId,
    cam: false,
    img: "https://images.unsplash.com/photo-1542831371-29b0f74f9713?auto=format&fit=crop&w=900&q=80",
  });

  const cCss = await insertCourse({
    code: "SKL-WEB-102",
    title: "Modern CSS & Responsive Design",
    slug: "modern-css-responsive-design",
    desc: "Build pixel-perfect responsive interfaces with Flexbox, CSS Grid, Tailwind CSS, animations, and dark mode.",
    catId: catWeb,
    duration: "4 Weeks",
    type: "certification",
    fee: 1499,
    skills: ["CSS3", "Flexbox & Grid", "Tailwind CSS", "Responsive Design"],
    outcomes: ["Architect scalable design systems", "Build responsive layouts across viewports"],
    instructorId: staffWebId,
    cam: false,
    img: "https://images.unsplash.com/photo-1507721999472-8ed4421c4af2?auto=format&fit=crop&w=900&q=80",
  });

  const cJs = await insertCourse({
    code: "SKL-WEB-103",
    title: "JavaScript Engineering Essentials",
    slug: "javascript-engineering-essentials",
    desc: "Deep dive into ES2025+, asynchronous programming, DOM APIs, closures, TypeScript basics, and clean code.",
    catId: catWeb,
    duration: "6 Weeks",
    type: "skill_program",
    fee: 2499,
    skills: ["JavaScript ES6+", "Async/Await", "DOM & Events", "TypeScript Basics"],
    outcomes: ["Write modular async JavaScript", "Consume REST APIs reliably"],
    instructorId: staffWebId,
    cam: true,
    img: "https://images.unsplash.com/photo-1579468118864-1b9ea3c0db4a?auto=format&fit=crop&w=900&q=80",
  });

  const cReact = await insertCourse({
    code: "SKL-WEB-104",
    title: "React & Next.js Frontend Mastery",
    slug: "react-nextjs-frontend-mastery",
    desc: "Build production React 19 and Next.js App Router apps with state management, hooks, and performance tuning.",
    catId: catWeb,
    duration: "8 Weeks",
    type: "skill_program",
    fee: 3999,
    skills: ["React 19", "Next.js App Router", "TypeScript", "State & Forms"],
    outcomes: ["Ship SSR and client-interactive React apps", "Optimize Core Web Vitals"],
    instructorId: staffWebId,
    cam: true,
    img: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=900&q=80",
  });

  const cFullStack = await insertCourse({
    code: "SKL-WEB-201",
    title: "Full Stack Web Development",
    slug: "full-stack-web-development",
    desc: "Complete industry bootcamp covering HTML, CSS, JavaScript, React, Node.js Backend APIs, PostgreSQL Databases, and a Capstone Project.",
    catId: catWeb,
    duration: "16 Weeks",
    type: "bootcamp",
    fee: 6999,
    skills: ["HTML & CSS", "JavaScript & React", "Node.js APIs", "PostgreSQL", "System Deployment"],
    outcomes: [
      "Architect end-to-end full-stack web applications",
      "Design normalized PostgreSQL schemas & secure REST APIs",
      "Deploy production applications with verified CI/CD",
    ],
    instructorId: staffWebId,
    cam: true,
    img: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80",
  });

  const cPython = await insertCourse({
    code: "SKL-PY-101",
    title: "Python Basics & Problem Solving",
    slug: "python-basics-problem-solving",
    desc: "Learn Python syntax, data structures, OOP, file handling, and algorithmic problem solving from scratch.",
    catId: catAi,
    duration: "5 Weeks",
    type: "certification",
    fee: 1499,
    skills: ["Python 3", "Data Structures", "OOP", "Algorithms"],
    outcomes: ["Solve computational problems in Python", "Build CLI and automation scripts"],
    instructorId: staffAiId,
    cam: false,
    img: "https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=900&q=80",
  });

  const cDataSci = await insertCourse({
    code: "SKL-AI-201",
    title: "Data Science & Machine Learning",
    slug: "data-science-machine-learning",
    desc: "Master Pandas, NumPy, data visualization, supervised/unsupervised ML models, and model evaluation.",
    catId: catAi,
    duration: "12 Weeks",
    type: "diploma",
    fee: 7499,
    skills: ["Pandas & NumPy", "Scikit-Learn", "Feature Engineering", "Model Deployment"],
    outcomes: ["Analyze real-world datasets", "Train and evaluate production ML pipelines"],
    instructorId: staffAiId,
    cam: true,
    img: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80",
  });

  const cJava = await insertCourse({
    code: "SKL-JV-101",
    title: "Java Basics & Object-Oriented Design",
    slug: "java-basics-oop",
    desc: "Master core Java, collections, generics, streams, exception handling, and clean OOP patterns.",
    catId: catJava,
    duration: "6 Weeks",
    type: "certification",
    fee: 1999,
    skills: ["Java 21", "OOP", "Collections & Streams", "Unit Testing"],
    outcomes: ["Design maintainable Java applications", "Master core JDK collections"],
    instructorId: staffWebId,
    cam: false,
    img: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80",
  });

  const cSpring = await insertCourse({
    code: "SKL-JV-201",
    title: "Spring Boot & Backend Development",
    slug: "spring-boot-backend-development",
    desc: "Build resilient microservices, REST APIs, Spring Security, JPA/PostgreSQL, and containerized deployments.",
    catId: catJava,
    duration: "10 Weeks",
    type: "skill_program",
    fee: 5999,
    skills: ["Spring Boot", "REST APIs", "Spring Security", "PostgreSQL"],
    outcomes: ["Ship secure enterprise microservices", "Implement JWT & RBAC in Spring"],
    instructorId: staffWebId,
    cam: true,
    img: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=80",
  });

  // Pending approval course (for Admin approval workflow demonstration)
  await insertCourse({
    code: "SKL-CLD-101",
    title: "Cloud Native & Docker Engineering",
    slug: "cloud-native-docker-engineering",
    desc: "Proposed curriculum covering containers, Kubernetes basics, observability, and zero-downtime releases.",
    catId: catJava,
    duration: "8 Weeks",
    type: "skill_program",
    fee: 4499,
    skills: ["Docker", "Kubernetes", "CI/CD", "Observability"],
    outcomes: ["Containerize multi-service apps", "Automate cloud deployment pipelines"],
    instructorId: staffWebId,
    status: "pending_approval",
    published: false,
    img: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=900&q=80",
  });

  // Assign mentors to courses
  // 1 course <-> 1 mentor mapping: each mentor handles one active course batch at a time
  await driver.query(
    `INSERT INTO course_mentors (course_id, mentor_id)
     VALUES
       ($1, $2),
       ($3, $2),
       ($4, $5),
       ($6, $7)`,
    [cHtml, mentorIds[0], cFullStack, cReact, mentorIds[1], cPython, mentorIds[2]]
  );

  // 4. Prerequisites & Smart Course Recommendations
  await driver.query(
    `INSERT INTO course_prerequisites (course_id, prerequisite_course_id)
     VALUES
       ($1, $2),
       ($3, $1),
       ($4, $3),
       ($5, $4),
       ($6, $7),
       ($8, $9)`,
    [cCss, cHtml, cJs, cReact, cFullStack, cDataSci, cPython, cSpring, cJava]
  );

  await driver.query(
    `INSERT INTO course_recommendations (course_id, recommended_course_id, relationship_type, benefit_summary, priority_order)
     VALUES
       ($1, $2, 'next', 'Style your semantic HTML pages with Flexbox, Grid, and Tailwind CSS.', 1),
       ($2, $3, 'next', 'Add dynamic interactivity, API calls, and ES6+ logic to your layouts.', 1),
       ($3, $4, 'next', 'Build component-driven SPAs and SSR apps using React 19 & Next.js.', 1),
       ($4, $5, 'advanced', 'Master backend APIs, PostgreSQL, and ship your Full Stack capstone.', 1),
       ($6, $7, 'next', 'Apply your Python skills to real datasets and Machine Learning pipelines.', 1),
       ($8, $9, 'next', 'Turn core Java proficiency into production Spring Boot microservices.', 1),
       ($1, $6, 'related', 'Expand your foundational programming skills with Python problem solving.', 2)`,
    [cHtml, cCss, cJs, cReact, cFullStack, cPython, cDataSci, cJava, cSpring]
  );

  // 5. Full LMS Modules, Lessons, Materials, 3 Practice Questions (Easy/Medium/Hard), & Main Exams (75% pass)
  const fullStackModules = [
    {
      title: "HTML",
      desc: "Semantic document structure, forms, media, and accessibility.",
      intro: "Learn how modern web browsers parse HTML5 documents and how semantic elements improve SEO and screen-reader accessibility.",
      objectives: ["Use semantic tags cleanly", "Build accessible forms with native validation", "Optimize document metadata"],
      videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      q: [
        { diff: "easy", text: "Which HTML5 element represents the dominant primary content of a document?", opts: ["<section>", "<main>", "<aside>", "<div>"], ans: 1, exp: "<main> uniquely identifies the primary content area for browsers and assistive technologies." },
        { diff: "medium", text: "Which attribute links a <label> explicitly to an <input> element?", opts: ["name", "id", "for", "aria-ref"], ans: 2, exp: "The 'for' attribute on <label> matches the 'id' of the form control." },
        { diff: "hard", text: "What happens when a <script> tag includes the 'defer' attribute?", opts: ["Blocks HTML parsing immediately", "Downloads in parallel and executes in order after parsing", "Executes before DOMContentLoaded in random order", "Runs only on user click"], ans: 1, exp: "Deferred scripts download asynchronously without blocking parsing and run in document order right before DOMContentLoaded." },
      ],
    },
    {
      title: "CSS",
      desc: "Modern layout engines with Flexbox, CSS Grid, and responsive utility tokens.",
      intro: "Master box model precision, CSS Grid 2D layouts, Flexbox alignment, and responsive breakpoints.",
      objectives: ["Build 2D layouts with CSS Grid", "Master Flexbox alignment", "Implement fluid typography and dark mode"],
      videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      q: [
        { diff: "easy", text: "Which CSS property switches a container into a Flexbox layout?", opts: ["position: flex", "display: flex", "layout: flex", "float: flex"], ans: 1, exp: "display: flex establishes a flex formatting context for direct children." },
        { diff: "medium", text: "In CSS Grid, what does 'grid-template-columns: repeat(3, 1fr)' create?", opts: ["Three rows of 1px", "Three equal-width flexible columns", "One column repeated 3 times vertically", "A fixed 300px grid"], ans: 1, exp: "1fr distributes available free space equally across three columns." },
        { diff: "hard", text: "Which CSS selector has the highest specificity?", opts: ["div.card > p", "#header .nav a", "button[type='submit']:hover", ".btn.primary.lg"], ans: 1, exp: "ID selectors (#header) contribute (1,0,0) specificity, outweighing any number of classes or element selectors." },
      ],
    },
    {
      title: "JavaScript",
      desc: "Closures, event loop, Promises, async/await, and DOM manipulation.",
      intro: "Understand how JavaScript executes single-threaded async code via the call stack, microtask queue, and Web APIs.",
      objectives: ["Handle Promises and async/await errors", "Use array higher-order methods", "Manipulate the DOM safely"],
      videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      q: [
        { diff: "easy", text: "Which keyword declares a block-scoped variable that cannot be reassigned?", opts: ["var", "let", "const", "static"], ans: 2, exp: "const creates a block-scoped read-only binding." },
        { diff: "medium", text: "Which queue runs resolved Promise .then() callbacks before the next macrotask?", opts: ["Render queue", "Microtask queue", "Heap stack", "Thread pool"], ans: 1, exp: "Promise reactions are scheduled on the microtask queue and drain before the next macrotask." },
        { diff: "hard", text: "What does Promise.allSettled(promises) resolve with if one promise rejects?", opts: ["Rejects immediately", "Resolves with an array of status objects for every promise", "Returns undefined", "Retries the rejected promise"], ans: 1, exp: "Promise.allSettled waits for every promise to settle and returns {status: 'fulfilled'|'rejected', ...} objects." },
      ],
    },
    {
      title: "React",
      desc: "Hooks, component composition, server/client boundaries, and Next.js routing.",
      intro: "Design reusable React components with predictable state, custom hooks, and App Router data flows.",
      objectives: ["Manage component state cleanly", "Avoid unnecessary re-renders", "Integrate validated forms"],
      videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      q: [
        { diff: "easy", text: "Which hook stores mutable component state that triggers re-renders on update?", opts: ["useRef", "useState", "useMemo", "useId"], ans: 1, exp: "useState returns a state value and setter that schedules a React re-render." },
        { diff: "medium", text: "Why should list items in React have stable unique 'key' props?", opts: ["Required for CSS styling", "Helps React reconciliation match elements across renders", "Enables server caching", "Prevents TypeScript errors only"], ans: 1, exp: "Stable keys let React preserve component state and avoid unnecessary DOM recreation." },
        { diff: "hard", text: "When should you prefer a Server Component over a Client Component in Next.js App Router?", opts: ["When using browser click handlers", "When fetching database data securely without shipping component JS to the browser", "When accessing window.localStorage", "When using Framer Motion animations"], ans: 1, exp: "Server Components execute exclusively on the server, keeping secrets safe and reducing client bundle size." },
      ],
    },
    {
      title: "Backend Development",
      desc: "REST API architecture, JWT authentication, RBAC, and input validation.",
      intro: "Build secure server-side APIs with Zod validation, HTTP-only sessions, rate limiting, and role-based access control.",
      objectives: ["Validate every API payload with Zod", "Implement server-side RBAC", "Design idempotent payment webhooks"],
      videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      q: [
        { diff: "easy", text: "Which HTTP status code indicates the user is authenticated but lacks permission for the resource?", opts: ["401", "403", "404", "409"], ans: 1, exp: "403 Forbidden means identity is known, but authorization/role permissions are insufficient." },
        { diff: "medium", text: "Why should session JWTs be stored in HttpOnly cookies instead of localStorage?", opts: ["Cookies hold larger data", "HttpOnly cookies cannot be read by JavaScript, mitigating XSS token theft", "localStorage expires faster", "Browsers encrypt localStorage only"], ans: 1, exp: "HttpOnly prevents client-side scripts from accessing the session token during an XSS attack." },
        { diff: "hard", text: "Why must payment gateway signatures be verified on the backend using crypto.timingSafeEqual?", opts: ["To speed up JSON parsing", "To prevent timing side-channel attacks when comparing HMAC digests", "To compress the payload", "To bypass CORS"], ans: 1, exp: "Constant-time comparison prevents attackers from inferring signature bytes from response latency." },
      ],
    },
    {
      title: "Database",
      desc: "PostgreSQL schema normalization, foreign keys, indexing, and Row Level Security.",
      intro: "Model relational entities cleanly in PostgreSQL with constraints, composite indexes, and RLS policies.",
      objectives: ["Normalize schemas to 3NF", "Write parameterized SQL queries", "Configure PostgreSQL RLS policies"],
      videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      q: [
        { diff: "easy", text: "Which constraint ensures every value in a column matches a primary key in another table?", opts: ["UNIQUE", "FOREIGN KEY", "CHECK", "DEFAULT"], ans: 1, exp: "FOREIGN KEY enforces referential integrity between parent and child tables." },
        { diff: "medium", text: "Why are parameterized SQL queries ($1, $2) mandatory in backend services?", opts: ["Faster network compression", "They separate SQL code from user data, preventing SQL injection", "Required by JSONB", "Automatic pagination"], ans: 1, exp: "Parameterized queries prevent user input from altering query structure." },
        { diff: "hard", text: "What does Row Level Security (RLS) in PostgreSQL enforce?", opts: ["Encrypts table backups", "Filters rows returned or modified per database policy at the engine level", "Locks tables during migrations", "Replicates indexes automatically"], ans: 1, exp: "RLS attaches per-row predicates directly inside PostgreSQL for defense-in-depth." },
      ],
    },
    {
      title: "Final Project",
      desc: "Capstone architecture, verification, testing, and production deployment.",
      intro: "Bring together frontend, backend, database, security, and observability to deliver a real-world capstone.",
      objectives: ["Deliver an end-to-end tested web app", "Document architecture and env configuration", "Pass the final proctored evaluation"],
      videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      q: [
        { diff: "easy", text: "Which file documents required environment variables without exposing real secrets?", opts: [".env.local", ".env.example", "package.json", "tsconfig.json"], ans: 1, exp: ".env.example serves as a safe template committed to version control." },
        { diff: "medium", text: "What is the purpose of an audit log in a production EdTech platform?", opts: ["Cache static images", "Record immutable administrative & security actions for accountability", "Minify CSS", "Store user passwords"], ans: 1, exp: "Audit logs provide traceability for sensitive actions like approvals, suspensions, and revocations." },
        { diff: "hard", text: "Before issuing a verified digital certificate, what must the server confirm?", opts: ["Client UI showed a confetti animation", "All required modules, >=75% exams, and assignments passed in the DB", "The student clicked download twice", "LocalStorage flag is true"], ans: 1, exp: "Certificate eligibility must always be verified server-side against persisted database records." },
      ],
    },
  ];

  let firstLessonIds: string[] = [];
  let firstExamId: string | null = null;
  let fullStackFinalExamId: string | null = null;
  let fullStackFirstModuleId: string | null = null;

  for (let i = 0; i < fullStackModules.length; i++) {
    const m = fullStackModules[i];
    const modRes = await driver.query<{ id: string }>(
      `INSERT INTO course_modules (course_id, module_order, title, description, introduction, learning_objectives, estimated_minutes, is_required)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, 90, TRUE) RETURNING id`,
      [cFullStack, i + 1, m.title, m.desc, m.intro, JSON.stringify(m.objectives)]
    );
    const modId = modRes.rows[0].id;
    if (i === 0) fullStackFirstModuleId = modId;

    const l1 = (
      await driver.query<{ id: string }>(
        `INSERT INTO lessons (module_id, lesson_order, title, lesson_type, video_url, text_content, practical_example, duration_minutes)
         VALUES ($1, 1, $2, 'video', $3, $4, $5, 25) RETURNING id`,
        [
          modId,
          `${m.title}: Core Concepts & Architecture`,
          m.videoUrl,
          `${m.intro}\n\nKey Takeaways:\n- ${m.objectives.join("\n- ")}`,
          `// Practical Example for ${m.title}\nexport function moduleCheck() {\n  return "Grindit Up ${m.title} lab verified";\n}`,
        ]
      )
    ).rows[0].id;

    const l2 = (
      await driver.query<{ id: string }>(
        `INSERT INTO lessons (module_id, lesson_order, title, lesson_type, text_content, practical_example, duration_minutes)
         VALUES ($1, 2, $2, 'lab', $3, $4, 30) RETURNING id`,
        [
          modId,
          `${m.title}: Guided Hands-On Lab`,
          `Follow the guided engineering walkthrough for ${m.title} and verify edge cases before taking the module exam.`,
          `// Lab Starter\n// Implement and test ${m.title} requirements step by step.`,
        ]
      )
    ).rows[0].id;

    if (i === 0) firstLessonIds = [l1, l2];

    await driver.query(
      `INSERT INTO learning_materials (module_id, course_id, title, material_type, file_url, file_size_bytes, uploaded_by)
       VALUES ($1, $2, $3, 'pdf', $4, 245760, $5)`,
      [
        modId,
        cFullStack,
        `${m.title} Study Guide & Cheat Sheet (PDF)`,
        `/api/materials/sample-guide?topic=${encodeURIComponent(m.title)}`,
        staffWebId,
      ]
    );

    // Practice Quiz (exactly 3 questions: Easy, Medium, Hard)
    const pqId = (
      await driver.query<{ id: string }>(
        `INSERT INTO practice_quizzes (module_id, title, description)
         VALUES ($1, $2, '3-question ungraded practice check (Easy, Medium, Hard) with instant explanations.') RETURNING id`,
        [modId, `${m.title} Practice Quiz`]
      )
    ).rows[0].id;

    for (const qItem of m.q) {
      await driver.query(
        `INSERT INTO questions (practice_quiz_id, difficulty, question_text, options, correct_option_index, explanation)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
        [pqId, qItem.diff, qItem.text, JSON.stringify(qItem.opts), qItem.ans, qItem.exp]
      );
    }

    // Main Module Examination (75% mandatory pass)
    const isFinal = i === fullStackModules.length - 1;
    const examId = (
      await driver.query<{ id: string }>(
        `INSERT INTO main_examinations (
          module_id, course_id, title, description, is_final_exam, question_count,
          duration_minutes, pass_percentage, max_attempts, randomize_questions, randomize_options, camera_required
        ) VALUES ($1, $2, $3, $4, $5, 4, 15, 75.00, 5, TRUE, TRUE, $6) RETURNING id`,
        [
          modId,
          cFullStack,
          isFinal ? `Final Capstone Proctored Examination` : `${m.title} Main Module Examination`,
          `Mandatory evaluated exam. Minimum 75% required to pass.${isFinal ? " Camera verification enabled." : ""}`,
          isFinal,
          isFinal,
        ]
      )
    ).rows[0].id;

    if (i === 0) firstExamId = examId;
    if (isFinal) fullStackFinalExamId = examId;

    // 4 evaluated exam questions per module
    for (const qItem of m.q) {
      await driver.query(
        `INSERT INTO questions (exam_id, difficulty, question_text, options, correct_option_index, explanation)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
        [examId, qItem.diff, qItem.text, JSON.stringify(qItem.opts), qItem.ans, qItem.exp]
      );
    }
    await driver.query(
      `INSERT INTO questions (exam_id, difficulty, question_text, options, correct_option_index, explanation)
       VALUES ($1, 'medium', $2, $3::jsonb, 0, $4)`,
      [
        examId,
        `In ${m.title}, which practice best supports production maintainability?`,
        JSON.stringify([
          "Consistent structure, validation, and automated verification",
          "Skipping error handling to save lines",
          "Hardcoding environment secrets inside components",
          "Ignoring responsive and accessibility checks",
        ]),
        `Production ${m.title} engineering relies on clean structure, validation, and testing.`,
      ]
    );
  }

  // Also seed a complete 1-module structure for HTML5, CSS, JS, React, Python, Data Science, Java, Spring Boot so every course is genuinely learnable!
  const otherCourses = [
    { id: cHtml, name: "HTML5 Foundations", instr: staffWebId },
    { id: cCss, name: "CSS Grid & Flexbox", instr: staffWebId },
    { id: cJs, name: "JavaScript Async & ES6+", instr: staffWebId },
    { id: cReact, name: "React & Next.js Patterns", instr: staffWebId },
    { id: cPython, name: "Python Core Syntax", instr: staffAiId },
    { id: cDataSci, name: "Applied ML Modeling", instr: staffAiId },
    { id: cJava, name: "Java OOP Foundations", instr: staffWebId },
    { id: cSpring, name: "Spring Boot REST APIs", instr: staffWebId },
  ];

  for (const oc of otherCourses) {
    const modId = (
      await driver.query<{ id: string }>(
        `INSERT INTO course_modules (course_id, module_order, title, description, introduction, learning_objectives, estimated_minutes, is_required)
         VALUES ($1, 1, $2, $3, $4, '["Master core concepts","Complete hands-on lab","Pass evaluation >= 75%"]'::jsonb, 60, TRUE) RETURNING id`,
        [oc.id, oc.name, `Core module for ${oc.name}`, `Welcome to ${oc.name}. Work through the lecture, study guide, 3-question practice quiz, and main exam.`]
      )
    ).rows[0].id;

    await driver.query(
      `INSERT INTO lessons (module_id, lesson_order, title, lesson_type, video_url, text_content, practical_example, duration_minutes)
       VALUES ($1, 1, $2, 'video', 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', $3, $4, 20)`,
      [
        modId,
        `${oc.name}: Complete Walkthrough`,
        `Comprehensive guided lesson for ${oc.name}, covering architecture, best practices, and real project scenarios.`,
        `// ${oc.name} verified example snippet`,
      ]
    );

    await driver.query(
      `INSERT INTO learning_materials (module_id, course_id, title, material_type, file_url, file_size_bytes, uploaded_by)
       VALUES ($1, $2, $3, 'pdf', $4, 180000, $5)`,
      [modId, oc.id, `${oc.name} Reference Notes`, `/api/materials/sample-guide?topic=${encodeURIComponent(oc.name)}`, oc.instr]
    );

    const pqId = (
      await driver.query<{ id: string }>(
        `INSERT INTO practice_quizzes (module_id, title) VALUES ($1, $2) RETURNING id`,
        [modId, `${oc.name} Practice Quiz`]
      )
    ).rows[0].id;

    for (const [idx, diff] of (["easy", "medium", "hard"] as const).entries()) {
      await driver.query(
        `INSERT INTO questions (practice_quiz_id, difficulty, question_text, options, correct_option_index, explanation)
         VALUES ($1, $2, $3, $4::jsonb, 0, $5)`,
        [
          pqId,
          diff,
          `[${diff.toUpperCase()}] Which engineering principle is fundamental in ${oc.name} (Check ${idx + 1})?`,
          JSON.stringify([
            "Clean modular design with clear separation of concerns",
            "Duplicating logic across every component",
            "Bypassing validation checks",
            "Ignoring edge-case error handling",
          ]),
          `Clean modular design is key to scaling ${oc.name} systems.`,
        ]
      );
    }

    const exId = (
      await driver.query<{ id: string }>(
        `INSERT INTO main_examinations (module_id, course_id, title, is_final_exam, question_count, duration_minutes, pass_percentage, camera_required)
         VALUES ($1, $2, $3, TRUE, 4, 15, 75.00, FALSE) RETURNING id`,
        [modId, oc.id, `${oc.name} Final Examination`]
      )
    ).rows[0].id;

    for (let qn = 1; qn <= 4; qn++) {
      await driver.query(
        `INSERT INTO questions (exam_id, difficulty, question_text, options, correct_option_index, explanation)
         VALUES ($1, 'medium', $2, $3::jsonb, 0, $4)`,
        [
          exId,
          `Evaluated Question ${qn} for ${oc.name}: Select the production-recommended approach.`,
          JSON.stringify([
            "Follow standards, validate inputs, and verify outputs",
            "Hardcode secrets in frontend state",
            "Skip testing and documentation",
            "Disable error reporting",
          ]),
          `Always follow standards, validate inputs, and verify outputs.`,
        ]
      );
    }
  }

  // 6. Assignments & Submissions
  const assign1Id = (
    await driver.query<{ id: string }>(
      `INSERT INTO assignments (course_id, module_id, title, description, max_score, due_date, created_by)
       VALUES ($1, $2, 'Build a Responsive Portfolio Landing Page', 'Create a semantic HTML5 + modern CSS responsive landing page with accessible navigation and dark mode support. Submit your GitHub/live summary or PDF report.', 100, NOW() + INTERVAL '14 days', $3)
       RETURNING id`,
      [cFullStack, fullStackFirstModuleId, staffWebId]
    )
  ).rows[0].id;

  const assign2Id = (
    await driver.query<{ id: string }>(
      `INSERT INTO assignments (course_id, module_id, title, description, max_score, due_date, created_by)
       VALUES ($1, $2, 'REST API & PostgreSQL Schema Design', 'Design a normalized database schema and document 5 authenticated REST endpoints with Zod validation.', 100, NOW() + INTERVAL '21 days', $3)
       RETURNING id`,
      [cFullStack, fullStackFirstModuleId, staffWebId]
    )
  ).rows[0].id;

  // 7. Payments & Enrollments
  const pay1Id = (
    await driver.query<{ id: string }>(
      `INSERT INTO payments (user_id, course_id, razorpay_order_id, razorpay_payment_id, amount, currency, status, payment_method, mode, receipt_number)
       VALUES ($1, $2, 'order_seed_html_001', 'pay_seed_html_001', 999, 'INR', 'paid', 'upi', 'test_mode', 'RCPT-2026-0001')
       RETURNING id`,
      [student1Id, cHtml]
    )
  ).rows[0].id;

  const pay2Id = (
    await driver.query<{ id: string }>(
      `INSERT INTO payments (user_id, course_id, razorpay_order_id, razorpay_payment_id, amount, currency, status, payment_method, mode, receipt_number)
       VALUES ($1, $2, 'order_seed_fs_002', 'pay_seed_fs_002', 6999, 'INR', 'paid', 'card', 'test_mode', 'RCPT-2026-0002')
       RETURNING id`,
      [student1Id, cFullStack]
    )
  ).rows[0].id;

  const pay3Id = (
    await driver.query<{ id: string }>(
      `INSERT INTO payments (user_id, course_id, razorpay_order_id, razorpay_payment_id, amount, currency, status, payment_method, mode, receipt_number)
       VALUES ($1, $2, 'order_seed_react_003', 'pay_seed_react_003', 3999, 'INR', 'paid', 'upi', 'test_mode', 'RCPT-2026-0003')
       RETURNING id`,
      [student2Id, cReact]
    )
  ).rows[0].id;

  await driver.query(
    `INSERT INTO transactions (payment_id, user_id, transaction_ref, type, amount, status)
     VALUES
       ($1, $2, 'TXN-SKL-0001', 'charge', 999, 'paid'),
       ($3, $2, 'TXN-SKL-0002', 'charge', 6999, 'paid'),
       ($4, $5, 'TXN-SKL-0003', 'charge', 3999, 'paid')`,
    [pay1Id, student1Id, pay2Id, pay3Id, student2Id]
  );

  // Aarav completed HTML5 and is active in Full Stack Web Development with Mentor Rohan
  await driver.query(
    `INSERT INTO enrollments (user_id, course_id, preferred_mentor_id, assigned_mentor_id, payment_id, status, progress_percent, enrolled_at, completed_at, registration_data)
     VALUES
       ($1, $2, $3, $3, $4, 'completed', 100, NOW() - INTERVAL '45 days', NOW() - INTERVAL '10 days', '{"collegeName":"RV College of Engineering","rollNumber":"1RV22CS042","place":"Bengaluru","state":"Karnataka"}'::jsonb),
       ($1, $5, $3, $3, $6, 'active', 22, NOW() - INTERVAL '7 days', NULL, '{"collegeName":"RV College of Engineering","rollNumber":"1RV22CS042","place":"Bengaluru","state":"Karnataka"}'::jsonb),
       ($7, $8, $3, $3, $9, 'active', 35, NOW() - INTERVAL '12 days', NULL, '{"collegeName":"Anna University CEG","rollNumber":"2022103088","place":"Chennai","state":"Tamil Nadu"}'::jsonb)`,
    [student1Id, cHtml, mentorIds[0], pay1Id, cFullStack, pay2Id, student2Id, cReact, pay3Id]
  );
  await driver.query(
    `UPDATE enrollments SET preferred_mentor_id = $1, assigned_mentor_id = $1 WHERE user_id = $2 AND course_id = $3`,
    [mentorIds[1], student2Id, cReact]
  );

  await driver.query(
    `INSERT INTO mentor_assignments (student_id, mentor_id, course_id, assigned_by, status, notes)
     VALUES
       ($1, $2, $3, $4, 'active', 'Assigned based on Full Stack preference'),
       ($5, $6, $7, $4, 'active', 'Frontend track mentorship')`,
    [student1Id, mentorIds[0], cFullStack, adminId, student2Id, mentorIds[1], cReact]
  );

  // Seed initial lesson progress and 1 submitted assignment for faculty review
  if (firstLessonIds.length > 0) {
    await driver.query(
      `INSERT INTO lesson_progress (user_id, lesson_id, course_id, completed, completed_at, watch_seconds)
       VALUES ($1, $2, $3, TRUE, NOW() - INTERVAL '3 days', 1500)`,
      [student1Id, firstLessonIds[0], cFullStack]
    );
  }
  if (firstExamId) {
    await driver.query(
      `INSERT INTO quiz_attempts (user_id, exam_id, course_id, attempt_number, score_percent, correct_count, total_questions, passed, answers)
       VALUES ($1, $2, $3, 1, 100, 4, 4, TRUE, '[]'::jsonb)`,
      [student1Id, firstExamId, cFullStack]
    );
  }

  await driver.query(
    `INSERT INTO assignment_submissions (assignment_id, student_id, course_id, submission_text, status)
     VALUES ($1, $2, $3, 'Built a semantic portfolio using HTML5 landmarks, Flexbox/Grid, and ARIA labels. Deployed live preview.', 'submitted')`,
    [assign1Id, student1Id, cFullStack]
  );
  // Keep assign2Id referenced
  void assign2Id;
  void fullStackFinalExamId;

  // 8. Seed Verified Certificate SKL-2026-00001 with real PDF + QR
  const certCode = "SKL-2026-00001";
  const verifyUrl = `${getAppUrl()}/verify/${certCode}`;
  const pdfBuf = await renderCertificatePdfBuffer({
    certificateCode: certCode,
    recipientName: "Aarav Sharma",
    programTitle: "HTML5 & Semantic Web Foundations",
    durationText: "4 Weeks",
    completionDate: "2026-11-24",
    issueDate: "2026-11-25",
    verifyUrl,
  });
  const pdfUrl = await saveCertificatePdf(certCode, pdfBuf);

  await driver.query(
    `INSERT INTO certificates (
      certificate_code, user_id, course_id, recipient_name, program_title, duration_text,
      completion_date, issue_date, pdf_url, qr_verify_url, status, issued_by
    ) VALUES ($1, $2, $3, 'Aarav Sharma', 'HTML5 & Semantic Web Foundations', '4 Weeks', '2026-11-24', '2026-11-25', $4, $5, 'valid', $6)`,
    [certCode, student1Id, cHtml, pdfUrl, verifyUrl, adminId]
  );

  // 9. Seed Internships (Short-term, Long-term, Online, Project-based)
  const int1 = (
    await driver.query<{ id: string }>(
      `INSERT INTO internship_programs (
        title, slug, description, category, internship_type, duration, start_date, end_date,
        eligibility, required_skills, fee_amount, seats_total, seats_filled, instructor_id, mentor_id,
        modules, project_brief, assessment_criteria, status
      ) VALUES
        ('Full Stack Product Engineering Internship', 'fullstack-product-engineering', 'Build and ship a multi-tenant SaaS module with weekly code reviews and sprint demos.', 'Software Engineering', 'long_term', '12 Weeks', '2026-07-01', '2026-09-25', 'Final/Pre-final year CS/IT students', '["React","TypeScript","Node.js","PostgreSQL"]'::jsonb, 1999, 40, 14, $1, $2, '["Sprint 1: Architecture","Sprint 2: Core APIs","Sprint 3: Testing & Launch"]'::jsonb, 'Ship an analytics & workflow engine with full automated tests.', 'Code quality (40%), Architecture (30%), Demo presentation (30%)', 'active'),
        ('Frontend UI & Accessibility Sprint', 'frontend-ui-accessibility-sprint', 'Intensive 4-week guided internship crafting production design systems in Tailwind & React.', 'Frontend Engineering', 'short_term', '4 Weeks', '2026-06-15', '2026-07-15', 'Open to all web learners', '["HTML5","CSS3","React","Tailwind CSS"]'::jsonb, 0, 50, 22, $1, $2, '["Week 1: Tokens","Week 2: Components","Week 3: A11y","Week 4: Showcase"]'::jsonb, 'Deliver a 15-component accessible UI kit.', 'Visual polish, keyboard navigation, and Lighthouse score.', 'active'),
        ('Remote Applied AI Research Internship', 'remote-applied-ai-research', 'Collaborate online with AI mentors on RAG pipelines, evaluation harnesses, and ML dashboards.', 'Artificial Intelligence', 'online', '8 Weeks', '2026-07-10', '2026-09-05', 'Python fundamentals required', '["Python","Pandas","Machine Learning","APIs"]'::jsonb, 1499, 30, 11, $3, $4, '["Data Curation","Model Prototyping","Evaluation Benchmark"]'::jsonb, 'Build a domain-specific evaluation benchmark and interactive dashboard.', 'Accuracy metrics, reproducibility, and technical report.', 'active'),
        ('Capstone Cloud FinOps Project Internship', 'capstone-cloud-finops-project', 'Project-based industry immersion solving real cloud cost optimization challenges.', 'Cloud & DevOps', 'project_based', '6 Weeks', '2026-08-01', '2026-09-12', 'Basic backend or Linux familiarity', '["PostgreSQL","APIs","Analytics","Docker"]'::jsonb, 999, 25, 8, $1, $5, '["Discovery","Telemetry Pipeline","Executive Dashboard"]'::jsonb, 'Deliver a cloud spend anomaly detector.', 'System reliability and actionable cost insights.', 'active')
      RETURNING id`,
      [staffWebId, mentorIds[0], staffAiId, mentorIds[2], mentorIds[1]]
    )
  ).rows[0].id;

  const app1 = (
    await driver.query<{ id: string }>(
      `INSERT INTO internship_applications (internship_id, student_id, motivation, skills, status, reviewed_by)
       VALUES ($1, $2, 'Eager to apply Next.js and PostgreSQL skills on real production sprints.', '["React","TypeScript","PostgreSQL"]'::jsonb, 'approved', $3)
       RETURNING id`,
      [int1, student1Id, adminId]
    )
  ).rows[0].id;

  await driver.query(
    `INSERT INTO internship_enrollments (internship_id, student_id, application_id, progress_percent, status)
     VALUES ($1, $2, $3, 45, 'active')`,
    [int1, student1Id, app1]
  );

  // 10. Seed Workshops
  const ws1 = (
    await driver.query<{ id: string }>(
      `INSERT INTO workshops (title, slug, description, speaker_name, speaker_role, speaker_bio, workshop_date, duration_minutes, mode, meeting_link, seat_limit, fee_amount, certificate_enabled, status, created_by)
       VALUES
         ('System Design & Scalable APIs Live Masterclass', 'system-design-scalable-apis', 'Learn rate limiting, caching, database indexing, and production architecture patterns.', 'Vikram Nair', 'Principal Full Stack Instructor', '11+ years architecting high-throughput web systems.', NOW() + INTERVAL '5 days', 120, 'online', 'https://meet.grinditup.edu/ws-system-design', 150, 0, TRUE, 'upcoming', $1),
         ('Building Production AI Agents & RAG Pipelines', 'building-production-ai-agents', 'Hands-on workshop designing grounded tool-calling agents and evaluation suites.', 'Dr. Priya Krishnan', 'Lead AI Instructor', 'Ph.D. ML, IISc Bengaluru.', NOW() + INTERVAL '12 days', 150, 'hybrid', 'https://meet.grinditup.edu/ws-ai-agents', 100, 299, TRUE, 'upcoming', $2),
         ('Cracking Technical Interviews & Portfolio Reviews', 'cracking-technical-interviews', 'Live portfolio teardowns, resume clinics, and mock DSA/system design guidance.', 'Rohan Deshmukh', 'Senior Engineering Mentor', 'Mentored 500+ engineering graduates into product teams.', NOW() + INTERVAL '18 days', 90, 'online', 'https://meet.grinditup.edu/ws-interviews', 200, 0, TRUE, 'upcoming', $1)
       RETURNING id`,
      [staffWebId, staffAiId]
    )
  ).rows[0].id;

  await driver.query(
    `INSERT INTO workshop_registrations (workshop_id, user_id, attendance_status)
     VALUES ($1, $2, 'registered')`,
    [ws1, student1Id]
  );

  // 11. Reviews, Announcements, College Partnerships, Career Opportunities, Forum, Support Tickets, Mentor Meetings, Homepage CMS
  await driver.query(
    `INSERT INTO reviews (user_id, course_id, rating, title, comment, status)
     VALUES
       ($1, $2, 5, 'Crystal clear foundations!', 'The practice quizzes and instant explanations made semantic HTML and accessibility click immediately.', 'approved'),
       ($3, $4, 5, 'Structured mentorship that actually works', 'Having weekly mentor check-ins alongside real project assignments kept me accountable.', 'approved')`,
    [student1Id, cHtml, student2Id, cReact]
  );

  await driver.query(
    `INSERT INTO announcements (course_id, title, content, audience, is_pinned, created_by)
     VALUES
       (NULL, 'Summer 2026 Internship Cohort Open!', 'Applications for Short-Term and Long-Term Summer 2026 internships are now open in the Internships portal.', 'all', TRUE, $1),
       ($2, 'Live Architecture Q&A This Saturday', 'Join Principal Instructor Vikram Nair at 6:00 PM IST for a live full-stack debugging session.', 'students', FALSE, $3)`,
    [adminId, cFullStack, staffWebId]
  );

  await driver.query(
    `INSERT INTO college_partnerships (college_name, city, state, contact_person, contact_email, contact_phone, batch_name, assigned_course_id, student_count, status)
     VALUES
       ('RV College of Engineering', 'Bengaluru', 'Karnataka', 'Prof. Raghavendra Rao', 'placements@rvce.edu.in', '+91 80 6717 8000', 'RVCE-2026-FS-Batch-A', $1, 120, 'active'),
       ('NIT Trichy Training Cell', 'Tiruchirappalli', 'Tamil Nadu', 'Dr. Meenakshi Sundaram', 'tpo@nitt.edu', '+91 431 250 3000', 'NITT-2026-AI-Batch-1', $2, 85, 'active'),
       ('COEP Technological University', 'Pune', 'Maharashtra', 'Prof. Aditya Joshi', 'skills@coep.ac.in', '+91 20 2550 7000', 'COEP-2026-Web-Cohort', $3, 95, 'active')`,
    [cFullStack, cDataSci, cReact]
  );

  await driver.query(
    `INSERT INTO career_opportunities (title, company_name, location, job_type, salary_range, skills_required, apply_url, description)
     VALUES
       ('Associate Full Stack Engineer', 'NexaCloud Systems', 'Bengaluru (Hybrid)', 'full_time', '8 - 12 LPA', '["React","Next.js","TypeScript","PostgreSQL"]'::jsonb, 'https://careers.grinditup.edu/nexacloud-fs', 'Join a fast-growing cloud SaaS engineering team building developer dashboards.'),
       ('Junior Data & ML Engineer', 'QuantPulse Labs', 'Hyderabad / Remote', 'full_time', '7 - 10 LPA', '["Python","Pandas","Scikit-Learn","SQL"]'::jsonb, 'https://careers.grinditup.edu/quantpulse-ml', 'Work on predictive analytics pipelines and customer intelligence models.'),
       ('Backend Java Microservices Intern', 'FinGrid Technologies', 'Pune', 'internship', '25,000 / month', '["Java","Spring Boot","PostgreSQL"]'::jsonb, 'https://careers.grinditup.edu/fingrid-java', '6-month conversion-eligible internship on core banking APIs.')`,
    []
  );

  const threadId = (
    await driver.query<{ id: string }>(
      `INSERT INTO forum_threads (course_id, author_id, title, content)
       VALUES ($1, $2, 'Best strategy for passing Module 5 & 6 main exams on first attempt?', 'Any tips on structuring the REST API and PostgreSQL schema labs before attempting the 75% module exam?')
       RETURNING id`,
      [cFullStack, student1Id]
    )
  ).rows[0].id;

  await driver.query(
    `INSERT INTO forum_replies (thread_id, author_id, content, is_answer)
     VALUES ($1, $2, 'Complete all 3 practice quiz questions first, review the PDF study guide cheat sheet, and test parameterized queries in the lab before starting the timer!', TRUE)`,
    [threadId, facultyUserIds[0]]
  );

  await driver.query(
    `INSERT INTO mentor_meetings (mentor_id, student_id, course_id, scheduled_at, duration_minutes, topic, meeting_link, status)
     VALUES ($1, $2, $3, NOW() + INTERVAL '2 days', 30, 'Portfolio & Module 3 JavaScript Code Review', 'https://meet.grinditup.edu/mentor-rohan-aarav', 'confirmed')`,
    [mentorIds[0], student1Id, cFullStack]
  );

  await driver.query(
    `INSERT INTO support_tickets (user_id, subject, category, priority, description, status)
     VALUES ($1, 'Need guidance on switching preferred mentor slot', 'mentorship', 'low', 'Could we shift my weekly Thursday slot to Friday 6 PM IST?', 'open')`,
    [student1Id]
  );

  await driver.query(
    `INSERT INTO notifications (user_id, title, message, type, link_url)
     VALUES
       ($1, 'Welcome to Grindit Up!', 'Your Full Stack Web Development course and mentor Rohan Deshmukh are active.', 'success', '/student'),
       ($2, 'New Student Assigned', 'Aarav Sharma has been assigned to you for Full Stack Web Development.', 'info', '/mentor')`,
    [student1Id, mentorUserIds[0]]
  );

  await driver.query(
    `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
     VALUES
       ($1, 'admin', 'COURSE_APPROVED', 'course', $2, '{"courseCode":"SKL-WEB-201","title":"Full Stack Web Development"}'::jsonb),
       ($1, 'admin', 'MENTOR_ASSIGNED', 'enrollment', $3, '{"student":"Aarav Sharma","mentor":"Rohan Deshmukh"}'::jsonb),
       ($1, 'admin', 'CERTIFICATE_ISSUED', 'certificate', 'SKL-2026-00001', '{"recipient":"Aarav Sharma"}'::jsonb)`,
    [adminId, cFullStack, student1Id]
  );

  // 12. Homepage Content CMS (Admin-editable, including 6 Leadership Profiles!)
  const homepageSections: Array<{ key: string; content: unknown }> = [
    {
      key: "brand",
      content: {
        name: "GRINDIT UP",
        tagline: "Learn Skills. Build Careers. Shape Your Future.",
        heroHeadline: "Unlock Your Potential with Grindit Up",
        heroDescription:
          "Learn industry-ready skills, gain real-world experience through internships, connect with expert mentors and build your future.",
        announcementBanner: "Summer 2026 Cohort & Internship Registrations Now Open — Verified QR Certificates Included",
      },
    },
    {
      key: "about",
      content: {
        summary:
          "Grindit Up is an integrated EdTech, internship, and mentorship ecosystem uniting students, industry mentors, instructors, and partner colleges in one accountable learning platform.",
        mission:
          "To empower students with industry-relevant skills, practical knowledge, internships, workshops, professional mentorship and verified digital certifications.",
        vision:
          "To bridge the gap between campus education and high-impact technology careers through verified hands-on mastery.",
        goals: [
          "Deliver structured, outcome-driven skill programs with real evaluations.",
          "Connect every learner with vetted industry mentors and live project sprints.",
          "Issue tamper-evident, QR-verifiable digital credentials trusted by employers.",
        ],
        whyChoose: [
          { title: "75% Mastery Standard", description: "Every main module exam enforces rigorous 75% mastery and attempt tracking." },
          { title: "1:1 Mentor Guidance", description: "Dedicated faculty mentors review assignments, provide feedback, and host 1:1 sessions." },
          { title: "Real Internships & Workshops", description: "Short-term, long-term, online, and project-based internships integrated into your portfolio." },
          { title: "QR-Verified PDF Certificates", description: "Instant PDF certificates with unique IDs and public server-verified QR URLs." },
        ],
      },
    },
    {
      key: "leadership",
      content: [
        {
          id: "leader-1",
          roleTitle: "Founder",
          name: "Arjun Mehta",
          bio: "EdTech entrepreneur and former Principal Systems Architect dedicated to accessible industry-grade engineering education.",
          imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Arjun+Mehta&backgroundColor=1e1b4b",
        },
        {
          id: "leader-2",
          roleTitle: "Co-Founder",
          name: "Kavya Subramanian",
          bio: "Curriculum strategist & university partnership leader connecting 40+ engineering colleges with real-world internships.",
          imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Kavya+Subramanian&backgroundColor=4c1d95",
        },
        {
          id: "leader-3",
          roleTitle: "CEO",
          name: "Siddharth Menon",
          bio: "Scaling Grindit Up's platform operations, enterprise hiring networks, and verifiable credential standards globally.",
          imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Siddharth+Menon&backgroundColor=0f172a",
        },
        {
          id: "leader-4",
          roleTitle: "Technical Head",
          name: "Vikram Nair",
          bio: "Leads platform architecture, full-stack engineering tracks, cloud infrastructure, and assessment integrity.",
          imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Vikram+Nair&backgroundColor=0e7490",
        },
        {
          id: "leader-5",
          roleTitle: "Academic Head",
          name: "Dr. Ananya Rao",
          bio: "Ph.D. in Computer Science Education overseeing pedagogy, module rubrics, and academic accreditation.",
          imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Ananya+Rao&backgroundColor=6d28d9",
        },
        {
          id: "leader-6",
          roleTitle: "Senior Lecturer",
          name: "Dr. Priya Krishnan",
          bio: "Leads Applied AI, Data Science, and Machine Learning cohorts with hands-on capstone mentorship.",
          imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Priya+Krishnan&backgroundColor=0f766e",
        },
      ],
    },
    {
      key: "gallery",
      content: [
        {
          id: "gal-1",
          title: "Full Stack Capstone Demo Day",
          category: "Events",
          imageUrl: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=800&q=80",
          caption: "Students presenting production SaaS capstones to engineering mentors.",
        },
        {
          id: "gal-2",
          title: "AI & System Design Live Workshop",
          category: "Workshops",
          imageUrl: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80",
          caption: "Interactive hybrid technical workshop with 180+ participating learners.",
        },
        {
          id: "gal-3",
          title: "Summer Product Engineering Internship",
          category: "Internships",
          imageUrl: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80",
          caption: "Agile sprint standups during our 12-week product internship cohort.",
        },
        {
          id: "gal-4",
          title: "Peer Code Review & Hackathon",
          category: "Student Activities",
          imageUrl: "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=800&q=80",
          caption: "Collaborative debugging and architecture sprints across campus teams.",
        },
        {
          id: "gal-5",
          title: "Industry CTO Guest Lecture",
          category: "Guest Lectures",
          imageUrl: "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=800&q=80",
          caption: "Insights on scaling cloud-native microservices and engineering careers.",
        },
        {
          id: "gal-6",
          title: "Annual Convocation & Certificate Honors",
          category: "Achievements",
          imageUrl: "https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=800&q=80",
          caption: "Celebrating graduates earning verified Grindit Up honors.",
        },
      ],
    },
    {
      key: "testimonials",
      content: [
        {
          id: "test-1",
          name: "Aarav Sharma",
          role: "Final Year CSE, RVCE",
          course: "Full Stack Web Development",
          quote:
            "The 75% module exam rigor and Rohan's weekly code reviews pushed my portfolio to industry standards. I landed two product interviews right after completing my sprint.",
          avatarUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Aarav+Sharma&backgroundColor=0891b2",
          rating: 5,
        },
        {
          id: "test-2",
          name: "Ananya Iyer",
          role: "Frontend Intern, Anna University",
          course: "React & Next.js Frontend Mastery",
          quote:
            "Unlike passive video courses, Grindit Up forced me to build real labs, pass evaluated exams, and defend my architecture with a mentor.",
          avatarUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Ananya+Iyer&backgroundColor=7c3aed",
          rating: 5,
        },
        {
          id: "test-3",
          name: "Karthik Nair",
          role: "Junior ML Engineer",
          course: "Data Science & Machine Learning",
          quote:
            "QR-verifiable certificates attached directly to my resume gave recruiters instant confidence in my completed projects.",
          avatarUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Karthik+Nair&backgroundColor=1e1b4b",
          rating: 5,
        },
      ],
    },
  ];

  for (const sec of homepageSections) {
    await driver.query(
      `INSERT INTO homepage_content (section_key, content, updated_by)
       VALUES ($1, $2::jsonb, $3)`,
      [sec.key, JSON.stringify(sec.content), adminId]
    );
  }
}
