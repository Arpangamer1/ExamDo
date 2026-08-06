import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LogOut, Clipboard, Check, Key, Loader2, Award, TrendingUp, Search } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';

export default function StudentPanel() {
  const [examCode, setExamCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [selectedExam, setSelectedExam] = useState(null);
  const [examPassword, setExamPassword] = useState('');
  const [verifyingPassword, setVerifyingPassword] = useState(false);
  
  const navigate = useNavigate();
  const { showToast } = useToast();

  const studentName = sessionStorage.getItem('studentName');
  const studentUid = sessionStorage.getItem('studentUid');

  const handleCopyUid = () => {
    navigator.clipboard.writeText(studentUid);
    setCopied(true);
    showToast('Student ID copied to clipboard.', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('studentUid');
    sessionStorage.removeItem('studentName');
    showToast('Logged out.', 'info');
    navigate('/student/login');
  };

  const handleSearchExam = async (e) => {
    e.preventDefault();
    const cleanCode = examCode.trim().toUpperCase();
    if (!cleanCode) {
      showToast('Please enter an exam code.', 'warning');
      return;
    }

    try {
      setLoading(true);
      
      // Query public exam details
      const { data: exam, error } = await supabase
        .from('exams_public')
        .select('*')
        .eq('exam_code', cleanCode)
        .maybeSingle();

      if (error) throw error;

      if (!exam) {
        showToast('Exam not found. Please verify the code.', 'error');
        return;
      }

      // Check if student already attempted it, and if multiple attempts are blocked
      if (!exam.allow_multiple_attempts) {
        const { count, error: countError } = await supabase
          .from('submissions')
          .select('*', { count: 'exact', head: true })
          .eq('student_uid', studentUid)
          .eq('exam_id', exam.id);

        if (countError) throw countError;

        if (count > 0) {
          showToast('Multiple attempts are disabled for this exam.', 'warning');
          // Navigate to already attempted page
          navigate(`/student/exam/${cleanCode}?already=true`);
          return;
        }
      }

      // Handle password gate
      if (exam.is_protected) {
        setSelectedExam(exam);
        setShowPasswordModal(true);
      } else {
        // Safe passage, set auth token anyway
        sessionStorage.setItem(`exam_auth_${cleanCode}`, 'true');
        navigate(`/student/exam/${cleanCode}`);
      }
    } catch (error) {
      console.error('Error searching exam:', error);
      
      if (import.meta.env.DEV) {
        console.warn("Supabase unreachable. Checking local session for teacher-created exam.");
        
        // First check if the teacher already created this exam locally
        const cachedExam = sessionStorage.getItem(`mock_exam_${cleanCode}`);
        const cachedQuestions = sessionStorage.getItem(`mock_questions_${cleanCode}`);
        
        if (cachedExam && cachedQuestions) {
          // Use the actual teacher-created exam from sessionStorage
          sessionStorage.setItem(`exam_auth_${cleanCode}`, 'true');
          showToast('[DEV Mode] Found local exam data.', 'success');
          navigate(`/student/exam/${cleanCode}`);
          return;
        }

        // Also scan teacher_exams list for a matching exam_code
        const teacherExams = JSON.parse(sessionStorage.getItem('mock_teacher_exams') || '[]');
        const foundExam = teacherExams.find(e => e.exam_code === cleanCode);
        
        if (foundExam) {
          const publicExam = {
            id: foundExam.id,
            exam_code: foundExam.exam_code,
            title: foundExam.title,
            allow_multiple_attempts: foundExam.allow_multiple_attempts,
            is_protected: !!foundExam.exam_password,
            created_at: foundExam.created_at
          };
          sessionStorage.setItem(`mock_exam_${cleanCode}`, JSON.stringify(publicExam));
          sessionStorage.setItem(`exam_auth_${cleanCode}`, 'true');
          showToast('[DEV Mode] Found local exam data.', 'success');
          navigate(`/student/exam/${cleanCode}`);
          return;
        }
        
        // No matching exam found at all
        showToast('Exam not found. Make sure you created it first.', 'error');
        return;
      }
      
      showToast(error.message || 'Error looking up exam.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!examPassword) return;

    try {
      setVerifyingPassword(true);
      
      // Call Supabase RPC to check password
      const { data: isCorrect, error } = await supabase.rpc('check_exam_password', {
        p_exam_code: selectedExam.exam_code,
        p_password: examPassword
      });

      if (error) throw error;

      if (isCorrect) {
        // Authenticated! Store flag
        sessionStorage.setItem(`exam_auth_${selectedExam.exam_code}`, 'true');
        showToast('Password verified!', 'success');
        navigate(`/student/exam/${selectedExam.exam_code}`);
      } else {
        showToast('Incorrect password. Please try again.', 'error');
      }
    } catch (error) {
      console.error('Error verifying exam password:', error);
      showToast(error.message || 'Error checking password.', 'error');
    } finally {
      setVerifyingPassword(false);
    }
  };

  return (
    <div className="flex-grow flex flex-col p-6 md:p-12 max-w-6xl w-full mx-auto">
      {/* Header bar */}
      <header className="flex justify-between items-center py-4 border-b border-slate-100 mb-8">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Welcome, {studentName}</h1>
          <div className="flex items-center gap-2 mt-1 text-slate-400">
            <span className="text-xs font-mono">ID: {studentUid?.substring(0, 8)}...</span>
            <button
              onClick={handleCopyUid}
              className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-600 transition-colors"
              title="Copy student UID"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Clipboard className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-xs font-bold text-rose-500 hover:text-rose-600 bg-rose-50 hover:bg-rose-100/70 px-4 py-2 rounded-2xl transition-all cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Switch name
        </button>
      </header>

      {/* Main Bento Grid */}
      <main className="grid md:grid-cols-3 gap-6 flex-grow items-stretch">
        
        {/* Take an Exam (Primary Card) */}
        <div className="bento-card md:col-span-2 flex flex-col justify-between min-h-[300px] border-indigo-100/50 bg-indigo-50/10">
          <div className="max-w-md">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 mb-6 shadow-inner">
              <Search className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Take an Exam</h2>
            <p className="mt-2 text-slate-500 font-medium leading-relaxed">
              Enter the unique Exam Code shared by your teacher to access the questions. If the exam is protected, you will need the password.
            </p>
          </div>

          <form onSubmit={handleSearchExam} className="mt-8 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={examCode}
              onChange={(e) => setExamCode(e.target.value)}
              placeholder="Enter Exam Code (e.g. AB12CD)"
              className="flex-grow uppercase font-mono tracking-wider font-bold text-center sm:text-left py-3 px-4 bg-white border border-slate-200 rounded-2xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              maxLength={8}
              required
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading}
              className="py-3 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-md shadow-indigo-150 flex items-center justify-center gap-2 hover-lift transition-all-custom cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Start Exam'}
            </button>
          </form>
        </div>

        {/* Navigation Cards */}
        <div className="grid grid-rows-2 gap-6 h-full">
          {/* My Results Card */}
          <Link
            to="/student/results"
            className="bento-card flex flex-col justify-between group border-teal-50 bg-teal-50/10"
          >
            <div className="w-12 h-12 bg-teal-50 rounded-2xl flex items-center justify-center text-teal-600 shadow-inner">
              <Award className="w-6 h-6" />
            </div>
            <div className="mt-4">
              <h3 className="text-xl font-bold text-slate-800 group-hover:text-teal-600 transition-colors">
                My Results
              </h3>
              <p className="mt-1 text-xs text-slate-400 font-medium">
                View all your attempted exams and detailed score reviews.
              </p>
            </div>
          </Link>

          {/* My Progress Card */}
          <Link
            to="/student/progress"
            className="bento-card flex flex-col justify-between group border-sky-50 bg-sky-50/10"
          >
            <div className="w-12 h-12 bg-sky-50 rounded-2xl flex items-center justify-center text-sky-600 shadow-inner">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div className="mt-4">
              <h3 className="text-xl font-bold text-slate-800 group-hover:text-sky-600 transition-colors">
                My Progress
              </h3>
              <p className="mt-1 text-xs text-slate-400 font-medium">
                Analyze your performance trends and grades over time.
              </p>
            </div>
          </Link>
        </div>
      </main>

      {/* Password Protection Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white border border-slate-100 shadow-2xl rounded-3xl p-8 transform scale-100 transition-all duration-300">
            <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mb-6 mx-auto">
              <Key className="w-6 h-6" />
            </div>
            
            <h3 className="text-xl font-bold text-slate-800 text-center">Exam is Protected</h3>
            <p className="text-slate-400 text-xs text-center mt-2 px-4 leading-relaxed">
              "<strong>{selectedExam?.title}</strong>" requires an access password shared by your teacher.
            </p>

            <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-4">
              <input
                type="password"
                value={examPassword}
                onChange={(e) => setExamPassword(e.target.value)}
                placeholder="Enter Exam Password"
                className="block w-full py-3 px-4 bg-slate-50 border border-slate-200 rounded-2xl text-slate-800 text-center font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                required
                disabled={verifyingPassword}
                autoFocus
              />

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordModal(false);
                    setExamPassword('');
                    setSelectedExam(null);
                  }}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200/80 text-slate-600 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
                  disabled={verifyingPassword}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs shadow-md shadow-indigo-150 flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                  disabled={verifyingPassword}
                >
                  {verifyingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Enter Exam'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
