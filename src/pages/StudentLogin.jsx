import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, User, Loader2 } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';

export default function StudentLogin() {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      showToast('Please enter your name.', 'warning');
      return;
    }

    try {
      setLoading(true);
      
      // Check if student exists
      const { data: student, error: fetchError } = await supabase
        .from('students')
        .select('*')
        .eq('name', trimmedName)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (student) {
        // Exists, store profile
        sessionStorage.setItem('studentUid', student.uid);
        sessionStorage.setItem('studentName', student.name);
        showToast(`Welcome back, ${student.name}!`, 'success');
        navigate('/student/panel');
      } else {
        // Does not exist, create new student row
        const { data: newStudent, error: insertError } = await supabase
          .from('students')
          .insert([{ name: trimmedName }])
          .select()
          .single();

        if (insertError) throw insertError;

        sessionStorage.setItem('studentUid', newStudent.uid);
        sessionStorage.setItem('studentName', newStudent.name);
        showToast(`Profile created. Welcome, ${newStudent.name}!`, 'success');
        navigate('/student/panel');
      }
    } catch (error) {
      console.error('Error during student login:', error);
      
      // Fallback for local development if Supabase credentials are not configured or database is unreachable
      if (import.meta.env.DEV) {
        console.warn("Supabase not configured or unreachable. Using local developer student login fallback.");
        const mockUid = 'mock-student-uid-' + Math.random().toString(36).substring(2, 9);
        sessionStorage.setItem('studentUid', mockUid);
        sessionStorage.setItem('studentName', trimmedName);
        showToast(`[DEV Mode] Welcome, ${trimmedName}!`, 'success');
        navigate('/student/panel');
      } else {
        showToast(error.message || 'Could not sign in. Check connection.', 'error');
      }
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
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-slate-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="mb-6">
          <h1 className="text-3xl font-extrabold text-slate-900">Student Portal</h1>
          <p className="text-slate-400 text-sm mt-1">Enter your full name to start testing.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="student-name" className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Your Name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                <User className="w-5 h-5" />
              </div>
              <input
                id="student-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John Doe"
                className="block w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-slate-150 rounded-2xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
                required
                disabled={loading}
              />
            </div>
            <span className="text-[11px] text-slate-450 block">
              New here? Your profile will be created automatically.
            </span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-md shadow-indigo-100 flex items-center justify-center gap-2 hover-lift transition-all-custom cursor-pointer disabled:opacity-50 disabled:pointer-events-none disabled:transform-none"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              'Continue'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
