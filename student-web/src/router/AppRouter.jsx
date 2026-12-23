import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/LoginPage';
import { ProtectedRoute } from './ProtectedRoute';
import { useAuth } from '../hooks/useAuth';

const StudentOnboardingPage = lazy(() => import('../pages/StudentOnboardingPage').then(m => ({ default: m.StudentOnboardingPage })));
const DashboardPage = lazy(() => import('../pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const ProfilePage = lazy(() => import('../pages/ProfilePage').then(m => ({ default: m.ProfilePage })));
const CoursesPage = lazy(() => import('../pages/CoursesPage').then(m => ({ default: m.CoursesPage })));
const SubjectDetailsPage = lazy(() => import('../pages/SubjectDetailsPage').then(m => ({ default: m.SubjectDetailsPage })));
const ChapterReaderPage = lazy(() => import('../pages/ChapterReaderPage').then(m => ({ default: m.ChapterReaderPage })));
const BookmarksPage = lazy(() => import('../pages/BookmarksPage').then(m => ({ default: m.BookmarksPage })));
const AttendancePage = lazy(() => import('../pages/AttendancePage').then(m => ({ default: m.AttendancePage })));
const ResultsPage = lazy(() => import('../pages/ResultsPage').then(m => ({ default: m.ResultsPage })));
const NotificationsPage = lazy(() => import('../pages/NotificationsPage').then(m => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import('../pages/SettingsPage').then(m => ({ default: m.SettingsPage })));
const ContactPage = lazy(() => import('../pages/ContactPage').then(m => ({ default: m.ContactPage })));
const StudyMaterialsPage = lazy(() => import('../pages/StudyMaterialsPage').then(m => ({ default: m.StudyMaterialsPage })));

export function AppRouter() {
  const { user } = useAuth();
  const sessionKey = user?.id || 'guest';

  return (
    <Suspense fallback={<div role="status" className="p-8 text-center">Loading page…</div>}>
    <Routes>
        {/* Public Landing & Marketing Pages */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/landing" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Student Onboarding */}
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute>
              <StudentOnboardingPage key={sessionKey} />
            </ProtectedRoute>
          }
        />

        {/* Authenticated Student Portal */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout key={sessionKey} />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/courses/:classId/:subjectId" element={<SubjectDetailsPage />} />
          <Route
            path="/courses/:classId/:subjectId/materials"
            element={<StudyMaterialsPage />}
          />
          <Route
            path="/courses/:classId/:subjectId/:chapterId"
            element={<ChapterReaderPage />}
          />
          <Route path="/bookmarks" element={<BookmarksPage />} />
          <Route path="/attendance" element={<AttendancePage />} />
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
       </Routes>
    </Suspense>
  );
}
