import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Award, Calendar, FileText, ChevronRight } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';

export default function StudentResults() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const studentUid = sessionStorage.getItem('studentUid');
  const studentName = sessionStorage.getItem('studentName');

  const [loading, setLoading] = useState(true);
  const [resultsGrouped, setResultsGrouped] = useState([]);

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = async () => {
    try {
      setLoading(true);

      // Query submissions with join on exams
      const { data, error } = await supabase
        .from('submissions')
        .select(`
          id,
          attempt_number,
          score,
          total_marks,
          submitted_at,
          exam_id,
          exams (
            title,
            exam_code
          )
        `)
        .eq('student_uid', studentUid)
        .order('submitted_at', { ascending: false });

      if (error) throw error;

      // Group by exam_id
      const groups = {};
      data.forEach((sub) => {
        const examId = sub.exam_id;
        if (!groups[examId]) {
          groups[examId] = {
            examId,
            title: sub.exams?.title || 'Unknown Exam',
            examCode: sub.exams?.exam_code || '',
            submissions: [],
          };
        }
        groups[examId].submissions.push(sub);
      });

      // Process details for each exam group
      const processed = Object.values(groups).map((group) => {
        // Sort submissions by attempt number ascending
        const sorted = [...group.submissions].sort((a, b) => a.attempt_number - b.attempt_number);
        
        const firstAttempt = sorted[0];
        const latestAttempt = sorted[sorted.length - 1];
        
        return {
          ...group,
          firstScore: firstAttempt.score,
          totalMarks: firstAttempt.total_marks,
          latestScore: latestAttempt.score,
          totalAttempts: sorted.length,
          lastAttemptedAt: latestAttempt.submitted_at,
        };
      });

      setResultsGrouped(processed);
    } catch (error) {
      console.error('Error fetching student results:', error);
      showToast('Could not load exam results history.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  };

  if (loading) {
    return (
      <div className="flex-grow flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
      </div>
    );
  }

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
        <span className="text-xs font-bold text-slate-400">
          Student: {studentName}
        </span>
      </header>

      <main className="flex-grow flex flex-col">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-slate-900">My Results</h1>
          <p className="text-slate-400 text-sm mt-1">Review your performance across all attempted exams.</p>
        </div>

        {resultsGrouped.length === 0 ? (
          <div className="flex-grow flex flex-col items-center justify-center py-16 bg-white border border-slate-100 rounded-3xl p-8 text-center max-w-md mx-auto w-full">
            <Award className="w-12 h-12 text-slate-350 mb-4" />
            <h3 className="text-lg font-bold text-slate-800">No results found</h3>
            <p className="text-slate-450 text-xs mt-2 px-4 leading-relaxed">
              You haven't attempted any exams yet. Enter an Exam Code on the dashboard to take your first test.
            </p>
            <Link
              to="/student/panel"
              className="mt-6 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-150 transition-colors"
            >
              Take an Exam
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {resultsGrouped.map((result) => {
              const firstPercentage = Math.round((result.firstScore / result.totalMarks) * 100);
              
              const getGradeColor = (pct) => {
                if (pct >= 80) return 'text-emerald-500 bg-emerald-50';
                if (pct >= 50) return 'text-indigo-500 bg-indigo-50';
                return 'text-rose-500 bg-rose-50';
              };

              return (
                <div
                  key={result.examId}
                  className="bg-white border border-slate-150 rounded-3xl p-5 md:p-6 shadow-sm hover:border-slate-350 transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-650 flex-shrink-0">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 text-lg leading-tight line-clamp-1">{result.title}</h3>
                      <div className="flex items-center gap-3 mt-1.5 text-xs font-semibold text-slate-400">
                        <span className="bg-slate-100 py-0.5 px-2 rounded font-mono">CODE: {result.examCode}</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(result.lastAttemptedAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 border-slate-100 pt-4 md:pt-0">
                    <div className="flex gap-4 md:gap-8">
                      <div className="text-left md:text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">First Attempt</span>
                        <span className="text-lg font-black text-slate-800 block mt-0.5">
                          {result.firstScore} / {result.totalMarks}
                        </span>
                      </div>
                      
                      {result.totalAttempts > 1 && (
                        <div className="text-left md:text-right">
                          <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Latest ({result.totalAttempts}x)</span>
                          <span className="text-lg font-black text-slate-800 block mt-0.5">
                            {result.latestScore} / {result.totalMarks}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm ${getGradeColor(firstPercentage)}`}>
                        {firstPercentage}%
                      </div>
                      
                      <Link
                        to={`/student/exam/${result.examCode}/result`}
                        className="p-2 hover:bg-slate-50 border border-slate-150 rounded-xl text-slate-450 hover:text-slate-650 transition-colors"
                        title="View details"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
