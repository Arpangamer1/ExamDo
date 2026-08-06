import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { Loader2 } from 'lucide-react';

// Lazy-loaded pages for code splitting (reduces initial bundle from 900KB)
const LandingPage = lazy(() => import('./pages/LandingPage'));
const StudentLogin = lazy(() => import('./pages/StudentLogin'));
const StudentPanel = lazy(() => import('./pages/StudentPanel'));
const ExamAttempt = lazy(() => import('./pages/ExamAttempt'));
const ExamResult = lazy(() => import('./pages/ExamResult'));
const StudentResults = lazy(() => import('./pages/StudentResults'));
const StudentProgress = lazy(() => import('./pages/StudentProgress'));
const TeacherLogin = lazy(() => import('./pages/TeacherLogin'));
const TeacherPanel = lazy(() => import('./pages/TeacherPanel'));
const CreateExam = lazy(() => import('./pages/CreateExam'));
const ExamStats = lazy(() => import('./pages/ExamStats'));

// Suspense fallback for lazy loaded pages
function PageLoader() {
  return (
    <div className="flex-grow flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Loading...</span>
      </div>
    </div>
  );
}

// Route guards
const StudentRoute = ({ children }) => {
  const studentUid = sessionStorage.getItem('studentUid');
  if (!studentUid) {
    return <Navigate to="/student/login" replace />;
  }
  return children;
};

const TeacherRoute = ({ children }) => {
  const isTeacher = sessionStorage.getItem('isTeacher') === 'true';
  if (!isTeacher) {
    return <Navigate to="/teacher/login" replace />;
  }
  return children;
};

function App() {
  return (
    <ToastProvider>
      <Router>
        <div className="min-h-screen bg-[#FAFAFA] flex flex-col selection:bg-indigo-100 selection:text-indigo-900">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/student/login" element={<StudentLogin />} />
              <Route path="/teacher/login" element={<TeacherLogin />} />

              {/* Protected Student Routes */}
              <Route
                path="/student/panel"
                element={
                  <StudentRoute>
                    <StudentPanel />
                  </StudentRoute>
                }
              />
              <Route
                path="/student/exam/:examCode"
                element={
                  <StudentRoute>
                    <ExamAttempt />
                  </StudentRoute>
                }
              />
              <Route
                path="/student/exam/:examCode/result"
                element={
                  <StudentRoute>
                    <ExamResult />
                  </StudentRoute>
                }
              />
              <Route
                path="/student/results"
                element={
                  <StudentRoute>
                    <StudentResults />
                  </StudentRoute>
                }
              />
              <Route
                path="/student/progress"
                element={
                  <StudentRoute>
                    <StudentProgress />
                  </StudentRoute>
                }
              />

              {/* Protected Teacher Routes */}
              <Route
                path="/teacher/panel"
                element={
                  <TeacherRoute>
                    <TeacherPanel />
                  </TeacherRoute>
                }
              />
              <Route
                path="/teacher/create-exam"
                element={
                  <TeacherRoute>
                    <CreateExam />
                  </TeacherRoute>
                }
              />
              <Route
                path="/teacher/exam/:examCode/stats"
                element={
                  <TeacherRoute>
                    <ExamStats />
                  </TeacherRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </div>
      </Router>
    </ToastProvider>
  );
}

export default App;
