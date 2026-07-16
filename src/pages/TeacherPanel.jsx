import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Plus, BookOpen, LogOut, Users, Settings, Clipboard, Check, Calendar, ArrowRight, Loader2 } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';

export default function TeacherPanel() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const teacherName = sessionStorage.getItem('teacherName');

  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState([]);
  const [attemptsMap, setAttemptsMap] = useState({});
  const [copyCodeState, setCopyCodeState] = useState({});

  useEffect(() => {
    fetchTeacherExams();
  }, []);

  const fetchTeacherExams = async () => {
    try {
      setLoading(true);

      // 1. Fetch all exams
      let examsData = [];
      try {
        const { data, error: examsError } = await supabase
          .from('exams')
          .select('*')
          .order('created_at', { ascending: false });

        if (examsError) throw examsError;
        examsData = data || [];
      } catch (err) {
        if (import.meta.env.DEV) {
          const cached = sessionStorage.getItem('mock_teacher_exams');
          if (cached) examsData = JSON.parse(cached);
        }
      }
      setExams(examsData);

      if (examsData && examsData.length > 0) {
        // 2. Fetch submissions to compute attempts count for each exam
        const examIds = examsData.map(e => e.id);
        let subsData = [];
        try {
          const { data, error: subsError } = await supabase
            .from('submissions')
            .select('exam_id, student_uid')
            .in('exam_id', examIds);

          if (subsError) throw subsError;
          subsData = data || [];
        } catch (err) {
          if (import.meta.env.DEV) {
            const mockSubs = [];
            for (let i = 0; i < sessionStorage.length; i++) {
              const key = sessionStorage.key(i);
              if (key.startsWith('mock_submissions_')) {
                const data = JSON.parse(sessionStorage.getItem(key) || '[]');
                mockSubs.push(...data);
              }
            }
            subsData = mockSubs;
          }
        }

        // Group by exam_id to get total submissions and unique students
        const counts = {};
        examIds.forEach(id => {
          counts[id] = { total: 0, uniqueStudents: new Set() };
        });

        subsData?.forEach(sub => {
          if (counts[sub.exam_id]) {
            counts[sub.exam_id].total += 1;
            counts[sub.exam_id].uniqueStudents.add(sub.student_uid);
          }
        });

        // Convert Sets to sizes
        const finalCounts = {};
        Object.keys(counts).forEach(id => {
          finalCounts[id] = {
            totalAttempts: counts[id].total,
            uniqueCount: counts[id].uniqueStudents.size
          };
        });

        setAttemptsMap(finalCounts);
      }
    } catch (error) {
      console.error('Error fetching teacher data:', error);
      showToast('Could not load exams list.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('isTeacher');
    sessionStorage.removeItem('teacherName');
    showToast('Logged out.', 'info');
    navigate('/teacher/login');
  };

  const handleCopyCode = (code, e) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopyCodeState(prev => ({ ...prev, [code]: true }));
    showToast(`Exam Code ${code} copied!`, 'success');
    setTimeout(() => {
      setCopyCodeState(prev => ({ ...prev, [code]: false }));
    }, 2000);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  if (loading) {
    return (
      <div className="flex-grow flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-teal-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-grow flex flex-col p-6 md:p-12 max-w-6xl w-full mx-auto">
      {/* Header */}
      <header className="flex justify-between items-center py-4 border-b border-slate-100 mb-8">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Teacher Panel</h1>
          <p className="text-xs text-slate-400 font-semibold mt-1">Classroom: {teacherName}</p>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-xs font-bold text-rose-500 hover:text-rose-600 bg-rose-50 hover:bg-rose-100/70 px-4 py-2 rounded-2xl transition-all cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </header>

      {/* Main Grid */}
      <main className="grid md:grid-cols-3 gap-6 flex-grow items-start">
        {/* Create Exam Button Card (Left Bento Card) */}
        <div className="md:col-span-1 space-y-6">
          <Link
            to="/teacher/create-exam"
            className="bento-card block group border-teal-100/60 bg-teal-50/10 text-left min-h-[180px] p-8"
          >
            <div className="w-12 h-12 bg-teal-50 rounded-2xl flex items-center justify-center text-teal-600 mb-6 shadow-inner group-hover:bg-teal-600 group-hover:text-white transition-colors duration-300">
              <Plus className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 group-hover:text-teal-600 transition-colors">
              Create New Exam
            </h2>
            <p className="mt-2 text-slate-450 text-xs font-medium leading-relaxed">
              Design a new MCQ or open-text exam, attach images, set optional password gates, and publish.
            </p>
          </Link>
        </div>

        {/* My Exams List Card (Right/Center Bento Card) */}
        <div className="bento-card md:col-span-2 flex flex-col min-h-[400px] justify-between">
          <div className="w-full">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-500">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">My Exams</h3>
                  <p className="text-xs text-slate-400 font-medium">All exams created in this teacher space</p>
                </div>
              </div>
              <span className="text-xs font-bold text-slate-400 bg-slate-100 py-1.5 px-3 rounded-full">
                {exams.length} Total
              </span>
            </div>

            {exams.length === 0 ? (
              <div className="text-center py-16">
                <BookOpen className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                <p className="text-slate-550 text-sm font-semibold">No exams created yet.</p>
                <Link
                  to="/teacher/create-exam"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-teal-600 hover:text-teal-700 transition-colors"
                >
                  Create your first exam <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {exams.map((exam) => {
                  const stats = attemptsMap[exam.id] || { totalAttempts: 0, uniqueCount: 0 };
                  const isCopied = copyCodeState[exam.exam_code];

                  return (
                    <Link
                      key={exam.id}
                      to={`/teacher/exam/${exam.exam_code}/stats`}
                      className="group flex flex-col sm:flex-row sm:items-center justify-between py-4 hover:bg-slate-50/50 px-2 rounded-2xl transition-all duration-150"
                    >
                      <div className="flex-grow pr-4">
                        <h4 className="font-bold text-slate-800 text-base leading-tight group-hover:text-teal-650 transition-colors">
                          {exam.title}
                        </h4>
                        
                        <div className="flex items-center flex-wrap gap-x-4 gap-y-1.5 mt-2 text-xs font-semibold text-slate-400">
                          <button
                            onClick={(e) => handleCopyCode(exam.exam_code, e)}
                            className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-650 py-0.5 px-2 rounded font-mono transition-colors"
                            title="Copy code"
                          >
                            CODE: {exam.exam_code}
                            {isCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Clipboard className="w-3 h-3" />}
                          </button>
                          
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDate(exam.created_at)}
                          </span>

                          {exam.exam_password && (
                            <span className="bg-amber-50 text-amber-600 border border-amber-100 py-0.5 px-1.5 rounded text-[10px]">
                              Password Protected
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-6 mt-3 sm:mt-0 justify-between sm:justify-end border-t sm:border-t-0 border-slate-50 pt-3 sm:pt-0">
                        <div className="flex gap-4 text-left sm:text-right">
                          <div>
                            <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider block">Students</span>
                            <span className="text-sm font-bold text-slate-700 block mt-0.5">
                              {stats.uniqueCount}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider block">Attempts</span>
                            <span className="text-sm font-bold text-slate-700 block mt-0.5">
                              {stats.totalAttempts}
                            </span>
                          </div>
                        </div>
                        
                        <div className="w-8 h-8 rounded-full border border-slate-100 flex items-center justify-center text-slate-400 group-hover:text-teal-600 group-hover:border-teal-300 transition-all">
                          <ArrowRight className="w-4 h-4" />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
