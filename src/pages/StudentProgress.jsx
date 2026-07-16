import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Award, Calendar, Activity, ChevronRight } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';

export default function StudentProgress() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const studentUid = sessionStorage.getItem('studentUid');
  const studentName = sessionStorage.getItem('studentName');

  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState([]);
  const [examsMap, setExamsMap] = useState({});
  const [selectedExamId, setSelectedExamId] = useState('');

  useEffect(() => {
    fetchProgressData();
  }, []);

  const fetchProgressData = async () => {
    try {
      setLoading(true);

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
            exam_code,
            allow_multiple_attempts
          )
        `)
        .eq('student_uid', studentUid)
        .order('submitted_at', { ascending: true });

      if (error) throw error;

      setSubmissions(data || []);

      // Group exams
      const examDetails = {};
      data.forEach((sub) => {
        const examId = sub.exam_id;
        if (!examDetails[examId]) {
          examDetails[examId] = {
            id: examId,
            title: sub.exams?.title || 'Unknown Exam',
            examCode: sub.exams?.exam_code || '',
            allowMultiple: sub.exams?.allow_multiple_attempts || false,
            attempts: [],
          };
        }
        examDetails[examId].attempts.push(sub);
      });

      setExamsMap(examDetails);

      // Select the first exam by default
      const keys = Object.keys(examDetails);
      if (keys.length > 0) {
        setSelectedExamId(keys[0]);
      }

    } catch (error) {
      console.error('Error fetching progress data:', error);
      showToast('Could not load progress statistics.', 'error');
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

  // Aggregate stats
  const totalExams = Object.keys(examsMap).length;
  const totalAttempts = submissions.length;
  
  // Calculate average score percentage
  const avgPercentage = totalAttempts > 0
    ? Math.round(
        (submissions.reduce((acc, curr) => acc + (curr.score / curr.total_marks), 0) / totalAttempts) * 100
      )
    : 0;

  // Selected exam analysis
  const currentExam = examsMap[selectedExamId];
  const currentAttempts = currentExam?.attempts || [];
  const latestAttempt = currentAttempts[currentAttempts.length - 1];

  const lineData = currentAttempts.map((sub) => ({
    name: `Attempt ${sub.attempt_number}`,
    Score: sub.score,
  }));

  const correctCount = latestAttempt?.score || 0;
  const incorrectCount = (latestAttempt?.total_marks || 0) - correctCount;

  const pieData = [
    { name: 'Correct', value: correctCount, color: '#10b981' },
    { name: 'Incorrect', value: incorrectCount, color: '#f43f5e' }
  ].filter(item => item.value > 0);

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

      <main className="space-y-8 flex-grow">
        <div className="mb-4">
          <h1 className="text-3xl font-extrabold text-slate-900">My Progress</h1>
          <p className="text-slate-400 text-sm mt-1">Review your overall performance and improvement.</p>
        </div>

        {totalAttempts === 0 ? (
          <div className="flex-grow flex flex-col items-center justify-center py-16 bg-white border border-slate-100 rounded-3xl p-8 text-center max-w-md mx-auto w-full">
            <Activity className="w-12 h-12 text-slate-350 mb-4" />
            <h3 className="text-lg font-bold text-slate-800">No progress data</h3>
            <p className="text-slate-450 text-xs mt-2 px-4 leading-relaxed">
              Complete at least one exam attempt to generate your progress dashboard.
            </p>
            <Link
              to="/student/panel"
              className="mt-6 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-150 transition-colors"
            >
              Take an Exam
            </Link>
          </div>
        ) : (
          <>
            {/* Overview Stats Bento Cards */}
            <div className="grid grid-cols-3 gap-6">
              <div className="bento-card border-indigo-50 bg-indigo-50/5 flex flex-col justify-between py-6">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Exams Taken</span>
                <span className="text-3xl font-black text-indigo-650 block mt-2">{totalExams}</span>
              </div>
              <div className="bento-card border-teal-50 bg-teal-50/5 flex flex-col justify-between py-6">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Total Attempts</span>
                <span className="text-3xl font-black text-teal-650 block mt-2">{totalAttempts}</span>
              </div>
              <div className="bento-card border-sky-50 bg-sky-50/5 flex flex-col justify-between py-6">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Average Grade</span>
                <span className="text-3xl font-black text-sky-650 block mt-2">{avgPercentage}%</span>
              </div>
            </div>

            {/* Exam Detail Selector & Graphics */}
            <div className="bg-white border border-slate-150 rounded-3xl p-6 md:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6 mb-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Exam Analysis</h3>
                  <p className="text-xs text-slate-400 font-medium mt-0.5">Select an exam to view details.</p>
                </div>

                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-2xl py-2.5 px-4 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
                >
                  {Object.values(examsMap).map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title} (Code: {ex.examCode})
                    </option>
                  ))}
                </select>
              </div>

              {currentExam && (
                <div className="grid md:grid-cols-2 gap-8 items-stretch">
                  {/* Score progression chart */}
                  <div className="flex flex-col justify-between min-h-[260px]">
                    <div>
                      <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Score Trend</h4>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Performance over attempts</p>
                    </div>

                    <div className="h-44 my-4 flex items-center justify-center">
                      {currentAttempts.length > 1 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={lineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                            <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} domain={[0, latestAttempt?.total_marks || 'dataMax']} />
                            <Tooltip
                              contentStyle={{ background: '#fff', border: '1px solid #f1f5f9', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}
                            />
                            <Line
                              type="monotone"
                              dataKey="Score"
                              stroke="#4f46e5"
                              strokeWidth={3}
                              dot={{ r: 4, fill: '#4f46e5', strokeWidth: 2 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="text-center text-xs text-slate-450 px-6 font-semibold py-8 bg-slate-50/50 rounded-2xl w-full border border-slate-100 flex items-center justify-center flex-col">
                          <span>Only 1 attempt completed.</span>
                          {currentExam.allowMultiple && (
                            <span className="text-[10px] text-slate-400 mt-1">Take it again to see progression.</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Latest attempt Pie Chart */}
                  <div className="flex flex-col justify-between min-h-[260px] border-t md:border-t-0 md:border-l border-slate-100 pt-6 md:pt-0 md:pl-8">
                    <div>
                      <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Latest Attempt Accuracy</h4>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Attempt #{latestAttempt?.attempt_number} Breakdown</p>
                    </div>

                    <div className="h-44 my-4 flex items-center justify-center">
                      {pieData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={45}
                              outerRadius={65}
                              paddingAngle={3}
                              dataKey="value"
                            >
                              {pieData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{ background: '#fff', border: '1px solid #f1f5f9', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="text-slate-400 text-xs font-semibold">No data available</div>
                      )}
                    </div>

                    <div className="flex justify-center gap-4 text-[10px] font-bold">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="text-slate-600">Correct ({correctCount})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                        <span className="text-slate-600">Incorrect ({incorrectCount})</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
