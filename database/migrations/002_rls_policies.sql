-- ==============================================================================
-- GRINDIT UP Row Level Security Policies (Migration 002)
-- Designed for Supabase PostgreSQL when auth.uid() or session claims are active
-- ==============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_portfolios ENABLE ROW LEVEL SECURITY;

-- Note: Server-side Next.js API routes enforce RBAC via signed HTTP-only JWT sessions
-- and query using service-role / server DB connection, while RLS provides defense-in-depth
-- when deployed with Supabase Auth / PostgREST.

DROP POLICY IF EXISTS courses_public_read ON courses;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
CREATE POLICY courses_public_read ON courses
  FOR SELECT
  USING (status = 'approved' AND is_published = TRUE);

DROP POLICY IF EXISTS users_self_read ON users;
CREATE POLICY users_self_read ON users
  FOR SELECT
  USING (id = current_setting('app.current_user_id', TRUE)::uuid
         OR current_setting('app.current_user_role', TRUE) = 'admin');

DROP POLICY IF EXISTS enrollments_scoped_read ON enrollments;
CREATE POLICY enrollments_scoped_read ON enrollments
  FOR SELECT
  USING (user_id = current_setting('app.current_user_id', TRUE)::uuid
         OR current_setting('app.current_user_role', TRUE) IN ('admin', 'faculty', 'staff'));

DROP POLICY IF EXISTS payments_owner_or_admin ON payments;
CREATE POLICY payments_owner_or_admin ON payments
  FOR SELECT
  USING (user_id = current_setting('app.current_user_id', TRUE)::uuid
         OR current_setting('app.current_user_role', TRUE) = 'admin');

DROP POLICY IF EXISTS certificates_public_verify ON certificates;
CREATE POLICY certificates_public_verify ON certificates
  FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS notifications_owner_only ON notifications;
CREATE POLICY notifications_owner_only ON notifications
  FOR ALL
  USING (user_id = current_setting('app.current_user_id', TRUE)::uuid
         OR current_setting('app.current_user_role', TRUE) = 'admin');
