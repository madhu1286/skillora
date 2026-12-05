export type UserRole = "admin" | "student" | "faculty" | "mentor" | "staff";
export type UserStatus = "active" | "suspended" | "pending_verification";

export interface SessionUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  status: UserStatus;
  email_verified: boolean;
  avatar_url: string | null;
  phone: string | null;
  two_factor_reset_enabled?: boolean;
}

export interface LeadershipProfile {
  id: string;
  roleTitle: string;
  name: string;
  bio: string;
  imageUrl: string;
  linkedinUrl?: string;
}

export interface HomepageGalleryItem {
  id: string;
  title: string;
  category:
    | "Workshops"
    | "Internships"
    | "Student Activities"
    | "Events"
    | "Guest Lectures"
    | "Achievements";
  imageUrl: string;
  caption: string;
}

export interface HomepageTestimonial {
  id: string;
  name: string;
  role: string;
  course: string;
  quote: string;
  avatarUrl: string;
  rating: number;
}

export interface CourseSummary {
  id: string;
  course_code: string;
  title: string;
  slug: string;
  description: string;
  category_name?: string;
  image_url: string | null;
  duration: string;
  course_type: "skill_program" | "certification" | "bootcamp" | "diploma";
  fee_amount: number;
  currency: string;
  eligibility: string | null;
  learning_outcomes: string[];
  skills_covered: string[];
  instructor_id: string | null;
  instructor_name?: string | null;
  start_date: string | null;
  end_date: string | null;
  enrollment_deadline: string | null;
  certificate_available: boolean;
  requires_admin_cert_approval: boolean;
  camera_verification_required: boolean;
  status: "draft" | "pending_approval" | "approved" | "rejected";
  is_published: boolean;
  batch_closed: boolean;
}
