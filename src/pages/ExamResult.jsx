import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Loader2, ArrowLeft, Award, RotateCcw, Home, HelpCircle } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';

export default function ExamResult() {
  const { examCode } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const studentUid = sessionStorage.getItem('studentUid');
  const studentName = sessionStorage.getItem('studentName');

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [latestSubmission, setLatestSubmission] = useState(null);

  useEffect(() => {
    fetchResults();
  }, [examCode]);

  const fetchResults = async () => {
    try {
      setLoading(true);

      // Fetch exam details
      let examData = null;
      try {
        const { data, error: examError } = await supabase
          .from('exams_public')
          .select('*')
          .eq('exam_code', examCode)
          .maybeSingle();

        if (examError) throw examError;
        examData = data;
      } catch (err) {
        if (import.meta.env.DEV) {
          const cached = sessionStorage.getItem(`mock_exam_${examCode}`);
          if (cached) examData = JSON.parse(cached);
        }
      }

      if (!examData) {
        showToast('Exam not found.', 'error');
        navigate('/student/panel');
        return;
      }
      setExam(examData);

      // Fetch student submissions for this exam
      let subs = [];
      try {
        const { data, error: subsError } = await supabase
          .from('submissions')
          .select('*')
          .eq('student_uid', studentUid)
          .eq('exam_id', examData.id)
          .order('attempt_number', { ascending: true });

        if (subsError) throw subsError;
        subs = data;
      } catch (err) {
        if (import.meta.env.DEV) {
          const cached = sessionStorage.getItem(`mock_submissions_${examData.id}_${studentUid}`);
          if (cached) subs = JSON.parse(cached);
        }
      }

      if (!subs || subs.length === 0) {
        showToast('No submission found for this exam.', 'warning');
        navigate('/student/panel');
        return;
      }

      setSubmissions(subs);
      setLatestSubmission(subs[subs.length - 1]); // The newest one is at the end because we ordered ascending

    } catch (error) {
      console.error('Error fetching results:', error);
      showToast('Could not load results.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-grow flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
      </div>
    );
  }

  // Calculate stats for charts
  const correctCount = latestSubmission?.score || 0;
  const incorrectCount = (latestSubmission?.total_marks || 0) - correctCount;

  const pieData = [
    { name: 'Correct', value: correctCount, color: '#10b981' }, // Emerald-500
    { name: 'Incorrect', value: incorrectCount, color: '#f43f5e' } // Rose-500
  ].filter(item => item.value > 0); // Only show segments with value > 0

  const lineData = submissions.map(sub => ({
    name: `Attempt ${sub.attempt_number}`,
    Score: sub.score,
    Total: sub.total_marks
  }));

  const showLineChart = exam?.allow_multiple_attempts && submissions.length > 1;

  // Percentage calculations
  const percentage = latestSubmission
    ? Math.round((latestSubmission.score / latestSubmission.total_marks) * 100)
    : 0;

  const getGreeting = (pct) => {
    if (pct >= 90) return 'Outstanding Job!';
    if (pct >= 75) return 'Great Effort!';
    if (pct >= 50) return 'Well Done!';
    return 'Keep Practicing!';
  };

  const getPercentageColor = (pct) => {
    if (pct >= 80) return 'text-emerald-500 bg-emerald-50 border-emerald-100';
    if (pct >= 50) return 'text-indigo-500 bg-indigo-50 border-indigo-100';
    return 'text-rose-500 bg-rose-50 border-rose-100';
  };

  return (
    <div className="flex-grow flex flex-col p-6 md:p-12 max-w-5xl w-full mx-auto">
      {/* Header */}
      <header className="flex justify-between items-center py-4 mb-8">
        <Link
          to="/student/panel"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-slate-650 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Dashboard
        </Link>
        <span className="text-xs font-mono text-slate-400 font-semibold">
          Code: {examCode}
        </span>
      </header>

      {/* Main Container */}
      <main className="space-y-8 flex-grow">
        {/* Score Bento Card */}
        <div className="bg-white border border-slate-100 rounded-3xl p-8 shadow-sm flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-600 mb-4">
              <Award className="w-4 h-4" />
              Exam Completed
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 leading-tight">
              {getGreeting(percentage)}
            </h1>
            <p className="mt-2 text-slate-400 text-sm font-medium">
              You completed the exam "<strong>{exam?.title}</strong>". Check your results below.
            </p>
          </div>

          <div className="flex items-center gap-6">
            <div className={`w-28 h-28 rounded-2xl border flex flex-col items-center justify-center p-4 ${getPercentageColor(percentage)}`}>
              <span className="text-3xl font-black">{percentage}%</span>
              <span className="text-[10px] uppercase font-bold tracking-wider mt-1 opacity-80">Grade</span>
            </div>
            <div className="text-left">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Raw Score</span>
              <span className="text-4xl font-black text-slate-800 block mt-0.5">
                {latestSubmission?.score} <span className="text-xl text-slate-400 font-bold">/ {latestSubmission?.total_marks}</span>
              </span>
              <span className="text-xs text-slate-400 font-medium block mt-1">
                Attempt #{latestSubmission?.attempt_number}
              </span>
            </div>
          </div>
        </div>

        {/* Charts Section */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Pie Chart Card (Breakdown) */}
          <div className="bento-card flex flex-col justify-between min-h-[340px] items-stretch">
            <div>
              <h3 className="text-lg font-bold text-slate-800">Attempt Breakdown</h3>
              <p className="text-xs text-slate-400 font-medium mt-1">Correct vs incorrect questions for Attempt #{latestSubmission?.attempt_number}</p>
            </div>
            
            <div className="h-48 my-4 flex items-center justify-center">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={75}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ background: '#fff', border: '1px solid #f1f5f9', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }} 
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400 text-xs">
                  <HelpCircle className="w-8 h-8 mb-2 opacity-50" />
                  No data to show
                </div>
              )}
            </div>

            {/* Custom Legend */}
            <div className="flex justify-center gap-6 mt-2">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-slate-650">Correct ({correctCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500" />
                <span className="text-xs font-bold text-slate-650">Incorrect ({incorrectCount})</span>
              </div>
            </div>
          </div>

          {/* Line Chart Card (Attempts Trend) */}
          <div className="bento-card flex flex-col justify-between min-h-[340px] items-stretch">
            <div>
              <h3 className="text-lg font-bold text-slate-800">Progress History</h3>
              <p className="text-xs text-slate-400 font-medium mt-1">
                {showLineChart 
                  ? 'Your score progress across all attempts for this exam'
                  : 'Score progress chart will appear once you have multiple attempts'}
              </p>
            </div>

            <div className="h-48 my-4 flex items-center justify-center">
              {showLineChart ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} domain={[0, latestSubmission?.total_marks || 'dataMax']} />
                    <Tooltip 
                      contentStyle={{ background: '#fff', border: '1px solid #f1f5f9', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }} 
                    />
                    <Line type="monotone" dataKey="Score" stroke="#4f46e5" strokeWidth={3} dot={{ r: 5, fill: '#4f46e5', strokeWidth: 2 }} activeDot={{ r: 7 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400 text-xs text-center px-8">
                  <TrendingUpIcon className="w-8 h-8 mb-2 opacity-30 text-indigo-600" />
                  <span className="font-medium text-slate-450 leading-relaxed">
                    {exam?.allow_multiple_attempts 
                      ? "Take this exam again to see your score growth chart!" 
                      : "This exam only allows a single attempt."}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-center text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-2">
              {submissions.length} Total {submissions.length === 1 ? 'Attempt' : 'Attempts'}
            </div>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="flex flex-col sm:flex-row justify-center items-center gap-4 pt-6">
          <button
            onClick={() => navigate('/student/panel')}
            className="w-full sm:w-auto px-6 py-3.5 bg-slate-100 hover:bg-slate-200/80 text-slate-650 font-bold rounded-2xl text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Back to Dashboard
          </button>
          
          {exam?.allow_multiple_attempts && (
            <button
              onClick={() => {
                sessionStorage.setItem(`exam_auth_${examCode}`, 'true');
                navigate(`/student/exam/${examCode}`);
              }}
              className="w-full sm:w-auto px-6 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-150 hover-lift transition-all-custom cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Attempt Exam Again
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

// Fallback graphic for line chart empty state
function TrendingUpIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  );
}
