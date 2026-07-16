import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, User, Key, Loader2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export default function TeacherLogin() {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  const navigate = useNavigate();
  const { showToast } = useToast();

  const handleNextStep = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Please enter your name.', 'warning');
      return;
    }
    setStep(2);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!password) {
      showToast('Please enter your password.', 'warning');
      return;
    }

    try {
      setLoading(true);
      let success = false;
      let errorMsg = 'Incorrect password. Please try again.';

      // Attempt to hit the Netlify serverless function
      try {
        const response = await fetch('/.netlify/functions/verify-teacher-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });

        if (response.ok) {
          const data = await response.json();
          success = data.success;
        } else if (response.status === 404 && import.meta.env.DEV) {
          console.warn("Netlify function returned 404 in DEV mode. Triggering local developer fallback.");
          const expectedPassword = import.meta.env.VITE_TEACHER_PASSWORD || 'admin123';
          if (password === expectedPassword) {
            success = true;
          }
        } else {
          const data = await response.json().catch(() => ({}));
          errorMsg = data.error || errorMsg;
        }
      } catch (networkError) {
        // Fallback for local Vite dev environment when Netlify Dev is not running
        if (import.meta.env.DEV) {
          console.warn("Netlify serverless function not running. Using local developer environment fallback.");
          const expectedPassword = import.meta.env.VITE_TEACHER_PASSWORD || 'admin123';
          if (password === expectedPassword) {
            success = true;
          }
        } else {
          errorMsg = 'Verification service is currently unavailable. Please check Netlify configuration.';
        }
      }

      if (success) {
        sessionStorage.setItem('isTeacher', 'true');
        sessionStorage.setItem('teacherName', name.trim());
        showToast(`Welcome back, Teacher ${name.trim()}!`, 'success');
        navigate('/teacher/panel');
      } else {
        showToast(errorMsg, 'error');
      }
    } catch (err) {
      console.error('Teacher login error:', err);
      showToast('An unexpected error occurred.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-grow flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-100 shadow-sm rounded-3xl p-8 relative overflow-hidden">
        {/* Back Link */}
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-650 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-6">
          <h1 className="text-3xl font-extrabold text-slate-900">Teacher Portal</h1>
          <p className="text-slate-400 text-sm mt-1">Sign in to manage classroom exams.</p>
        </div>

        {step === 1 ? (
          /* Step 1: Teacher Name */
          <form onSubmit={handleNextStep} className="space-y-5 animate-in fade-in duration-200">
            <div className="space-y-1.5">
              <label htmlFor="teacher-name" className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Teacher Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                  <User className="w-5 h-5" />
                </div>
                <input
                  id="teacher-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Professor Smith"
                  className="block w-full pl-11 pr-4 py-3.5 bg-slate-50/50 border border-slate-150 rounded-2xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
                  required
                  autoFocus
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-4 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-2xl shadow-md shadow-teal-100 flex items-center justify-center gap-2 hover-lift transition-all-custom cursor-pointer"
            >
              Continue
            </button>
          </form>
        ) : (
          /* Step 2: Master Password */
          <form onSubmit={handleLogin} className="space-y-5 animate-in fade-in duration-200">
            <div className="space-y-1.5">
              <label htmlFor="teacher-password" className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Special Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                  <Key className="w-5 h-5" />
                </div>
                <input
                  id="teacher-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full pl-11 pr-4 py-3.5 bg-slate-50/50 border border-slate-150 rounded-2xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all font-medium"
                  required
                  disabled={loading}
                  autoFocus
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-grow py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
                disabled={loading}
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-grow py-3.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-2xl text-xs shadow-md shadow-teal-100 flex items-center justify-center gap-2 hover-lift transition-all-custom cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Login'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
