import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';

// Import Pages
import LandingPage from './pages/LandingPage';
import StudentLogin from './pages/StudentLogin';
import StudentPanel from './pages/StudentPanel';
import ExamAttempt from './pages/ExamAttempt';
import ExamResult from './pages/ExamResult';
import StudentResults from './pages/StudentResults';
import StudentProgress from './pages/StudentProgress';
import TeacherLogin from './pages/TeacherLogin';
import TeacherPanel from './pages/TeacherPanel';
import CreateExam from './pages/CreateExam';
import ExamStats from './pages/ExamStats';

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
        </div>
      </Router>
    </ToastProvider>
  );
}

export default App;
