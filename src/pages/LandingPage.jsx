import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, BookOpen, ChevronRight } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="flex-grow flex flex-col justify-between p-6 md:p-12 max-w-6xl w-full mx-auto">
      {/* Top Bar */}
      <header className="flex justify-between items-center py-4">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-xl shadow-md shadow-indigo-150">
            E
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-800">ExamDo</span>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-grow flex flex-col justify-center my-12 md:my-20">
        <div className="text-center max-w-2xl mx-auto mb-12 md:mb-16">
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Seamless Classroom <span className="text-indigo-600">Exams</span>
          </h1>
          <p className="mt-4 text-lg md:text-xl text-slate-500 leading-relaxed font-normal">
            A minimalist, lightweight platform built for teachers and students. Create, conduct, and review tests with zero clutter.
          </p>
        </div>

        {/* Bento Fork in the Road */}
        <div className="grid md:grid-cols-2 gap-6 max-w-4xl w-full mx-auto">
          {/* Student Card */}
          <Link
            to="/student/login"
            className="group bg-white border border-slate-100 rounded-3xl p-8 shadow-sm hover-lift transition-all-custom flex flex-col justify-between min-h-[260px] text-left relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50/40 rounded-full translate-x-10 -translate-y-10 group-hover:scale-110 transition-transform duration-300" />
            
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors duration-350 shadow-inner">
              <GraduationCap className="w-7 h-7" />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-1.5">
                For Students
                <ChevronRight className="w-5 h-5 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 text-indigo-600" />
              </h2>
              <p className="mt-2 text-slate-500 font-medium">
                Enter your name to access your student panel, take exams, and review your progress over time.
              </p>
            </div>
          </Link>

          {/* Teacher Card */}
          <Link
            to="/teacher/login"
            className="group bg-white border border-slate-100 rounded-3xl p-8 shadow-sm hover-lift transition-all-custom flex flex-col justify-between min-h-[260px] text-left relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-teal-50/40 rounded-full translate-x-10 -translate-y-10 group-hover:scale-110 transition-transform duration-300" />

            <div className="w-14 h-14 rounded-2xl bg-teal-50 flex items-center justify-center text-teal-600 group-hover:bg-teal-600 group-hover:text-white transition-colors duration-350 shadow-inner">
              <BookOpen className="w-7 h-7" />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-1.5">
                For Teachers
                <ChevronRight className="w-5 h-5 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 text-teal-600" />
              </h2>
              <p className="mt-2 text-slate-500 font-medium">
                Sign in with your password to create new exams, manage question papers, and check grades.
              </p>
            </div>
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center py-6 text-xs text-slate-400 font-medium border-t border-slate-100/60 mt-12">
        &copy; {new Date().getFullYear()} ExamDo. Simple and effective testing.
      </footer>
    </div>
  );
}
