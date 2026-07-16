import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Clipboard, Check, Users, Download, Loader2, ArrowUpDown, ChevronUp, ChevronDown } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';

export default function ExamStats() {
  const { examCode } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [studentsList, setStudentsList] = useState([]);
  const [copied, setCopied] = useState(false);

  // Sorting state
  const [sortField, setSortField] = useState('name'); // 'name' | 'score' | 'attempts'
  const [sortDirection, setSortDirection] = useState('asc'); // 'asc' | 'desc'

  useEffect(() => {
    fetchStats();
  }, [examCode]);

  const fetchStats = async () => {
    try {
      setLoading(true);

      // 1. Fetch exam details
      let examData = null;
      try {
        const { data, error: examError } = await supabase
          .from('exams')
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
        navigate('/teacher/panel');
        return;
      }
      setExam(examData);

      // 2. Fetch all students
      let allStudents = [];
      try {
        const { data, error: studentsError } = await supabase
          .from('students')
          .select('*')
          .order('name', { ascending: true });

        if (studentsError) throw studentsError;
        allStudents = data || [];
      } catch (err) {
        if (import.meta.env.DEV) {
          const mockStudentName = sessionStorage.getItem('studentName') || 'Demo Student';
          const mockStudentUid = sessionStorage.getItem('studentUid') || 'mock-student-uid';
          allStudents = [{ uid: mockStudentUid, name: mockStudentName }];
        }
      }

      // 3. Fetch submissions for this exam
      let submissions = [];
      try {
        const { data, error: subsError } = await supabase
          .from('submissions')
          .select('*')
          .eq('exam_id', examData.id)
          .order('attempt_number', { ascending: true });

        if (subsError) throw subsError;
        submissions = data || [];
      } catch (err) {
        if (import.meta.env.DEV) {
          const mockSubs = [];
          for (let i = 0; i < sessionStorage.length; i++) {
            const key = sessionStorage.key(i);
            if (key.startsWith(`mock_submissions_${examData.id}_`)) {
              const data = JSON.parse(sessionStorage.getItem(key) || '[]');
              mockSubs.push(...data);
            }
          }
          submissions = mockSubs;
        }
      }

      // Group submissions by student_uid
      const studentSubs = {};
      submissions?.forEach((sub) => {
        const uid = sub.student_uid;
        if (!studentSubs[uid]) {
          studentSubs[uid] = [];
        }
        studentSubs[uid].push(sub);
      });

      // Combine student and submission data
      const mergedList = allStudents.map((stud) => {
        const subs = studentSubs[stud.uid] || [];
        const attempted = subs.length > 0;
        
        // Find 1st attempt score
        const firstAttempt = subs.find(s => s.attempt_number === 1);
        const score = attempted && firstAttempt ? firstAttempt.score : null;
        const totalMarks = attempted && firstAttempt ? firstAttempt.total_marks : null;

        return {
          uid: stud.uid,
          name: stud.name,
          status: attempted ? 'Attempted' : 'Not Attempted',
          score,
          totalMarks,
          totalAttempts: subs.length,
        };
      });

      setStudentsList(mergedList);

    } catch (error) {
      console.error('Error fetching exam statistics:', error);
      showToast('Could not load statistics.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = () => {
    if (!exam) return;
    navigator.clipboard.writeText(exam.exam_code);
    setCopied(true);
    showToast('Exam code copied!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  // Sort students list
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedStudents = [...studentsList].sort((a, b) => {
    let valA = a[sortField];
    let valB = b[sortField];

    // Handle null values in sorting (e.g. unattempted scores)
    if (sortField === 'score') {
      valA = a.score !== null ? a.score : -1;
      valB = b.score !== null ? b.score : -1;
    }

    if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
    if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  // Aggregate stats
  const attemptedStudents = studentsList.filter(s => s.status === 'Attempted');
  const totalStudents = studentsList.length;
  const attemptsCount = studentsList.reduce((acc, curr) => acc + curr.totalAttempts, 0);

  // Average score of first attempts
  const firstAttemptScores = attemptedStudents.map(s => s.score).filter(s => s !== null);
  const totalMarksRef = attemptedStudents[0]?.totalMarks || 10; // Default fallback if no submission

  const averageScore = firstAttemptScores.length > 0
    ? Math.round(firstAttemptScores.reduce((acc, curr) => acc + curr, 0) / firstAttemptScores.length)
    : 0;

  const averagePercentage = attemptedStudents.length > 0
    ? Math.round(
        (attemptedStudents.reduce((acc, curr) => acc + (curr.score / curr.totalMarks), 0) / attemptedStudents.length) * 100
      )
    : 0;

  const handleExportCSV = () => {
    if (!exam) return;

    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Student Name,Status,1st Attempt Score,Total Marks,Total Attempts\n';

    studentsList.forEach((row) => {
      const scoreStr = row.score !== null ? row.score : 'N/A';
      const totalMarksStr = row.totalMarks !== null ? row.totalMarks : 'N/A';
      csvContent += `"${row.name}","${row.status}","${scoreStr}","${totalMarksStr}","${row.totalAttempts}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const safeTitle = exam.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    link.setAttribute('download', `${safeTitle}_stats.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Stats exported as CSV.', 'success');
  };

  const getSortIcon = (field) => {
    if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 opacity-40 ml-1 inline" />;
    return sortDirection === 'asc' 
      ? <ChevronUp className="w-3.5 h-3.5 ml-1 inline text-teal-650" />
      : <ChevronDown className="w-3.5 h-3.5 ml-1 inline text-teal-650" />;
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
      <header className="flex justify-between items-center py-4 mb-8">
        <Link
          to="/teacher/panel"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-slate-650 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Dashboard
        </Link>
        
        <button
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1.5 rounded-xl font-mono transition-colors cursor-pointer"
        >
          CODE: {exam?.exam_code}
          {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Clipboard className="w-3 h-3" />}
        </button>
      </header>

      {/* Main Container */}
      <main className="space-y-8 flex-grow">
        {/* Title Block */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-6">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 leading-tight">
              {exam?.title}
            </h1>
            <p className="text-slate-400 text-xs mt-1.5 font-medium">
              Detailed statistics and students grades list.
            </p>
          </div>
          
          <button
            onClick={handleExportCSV}
            disabled={attemptedStudents.length === 0}
            className="w-full sm:w-auto px-5 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-md shadow-teal-100 hover-lift transition-all-custom disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export as CSV
          </button>
        </div>

        {/* Aggregates Summary Bento Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {/* Attempted Students */}
          <div className="bento-card border-slate-100 bg-slate-50/10 flex flex-col justify-between py-6">
            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Students Finished</span>
            <span className="text-3xl font-black text-slate-800 block mt-2">
              {attemptedStudents.length} <span className="text-base text-slate-400 font-bold">/ {totalStudents}</span>
            </span>
          </div>

          {/* Total attempts */}
          <div className="bento-card border-slate-100 bg-slate-50/10 flex flex-col justify-between py-6">
            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Total Attempts</span>
            <span className="text-3xl font-black text-slate-800 block mt-2">
              {attemptsCount}
            </span>
          </div>

          {/* Average Score */}
          <div className="bento-card border-slate-100 bg-slate-50/10 flex flex-col justify-between py-6">
            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Avg. First-Attempt Score</span>
            <span className="text-3xl font-black text-slate-800 block mt-2">
              {attemptedStudents.length > 0 ? (
                <>
                  {averageScore} <span className="text-base text-slate-400 font-bold">/ {totalMarksRef}</span>
                  <span className="text-xs font-bold text-teal-600 bg-teal-50 border border-teal-100 py-0.5 px-2 rounded-full ml-3 inline-block align-middle">
                    {averagePercentage}%
                  </span>
                </>
              ) : (
                'N/A'
              )}
            </span>
          </div>
        </div>

        {/* Data Table Card */}
        <div className="bg-white border border-slate-150 rounded-3xl overflow-hidden shadow-sm">
          {totalStudents === 0 ? (
            <div className="text-center py-16 px-6">
              <Users className="w-12 h-12 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-500 font-semibold">No students in database.</p>
              <p className="text-xs text-slate-400 mt-1">Once students register by name, they will appear in this list.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    <th 
                      onClick={() => handleSort('name')}
                      className="py-4 px-6 cursor-pointer hover:bg-slate-100/70 transition-colors select-none w-1/3"
                    >
                      Student Name {getSortIcon('name')}
                    </th>
                    <th className="py-4 px-6 select-none w-1/4">
                      Status
                    </th>
                    <th 
                      onClick={() => handleSort('score')}
                      className="py-4 px-6 cursor-pointer hover:bg-slate-100/70 transition-colors select-none text-center w-1/5"
                    >
                      Score (1st attempt) {getSortIcon('score')}
                    </th>
                    <th 
                      onClick={() => handleSort('attempts')}
                      className="py-4 px-6 cursor-pointer hover:bg-slate-100/70 transition-colors select-none text-center w-1/5"
                    >
                      Total Attempts {getSortIcon('attempts')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                  {sortedStudents.map((student) => {
                    const hasAttempted = student.status === 'Attempted';
                    
                    // Grade threshold color styling
                    const getScoreColor = () => {
                      if (!hasAttempted) return 'text-slate-400';
                      const pct = (student.score / student.totalMarks) * 100;
                      if (pct >= 80) return 'text-emerald-600';
                      if (pct >= 50) return 'text-indigo-600';
                      return 'text-rose-500';
                    };

                    return (
                      <tr key={student.uid} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-4 px-6 text-slate-800 font-bold">
                          {student.name}
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[10px] font-bold py-1 px-3 rounded-full border ${
                              hasAttempted
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                : 'bg-slate-150 text-slate-500 border-slate-200'
                            }`}
                          >
                            {student.status}
                          </span>
                        </td>
                        <td className={`py-4 px-6 text-center font-black ${getScoreColor()}`}>
                          {hasAttempted ? (
                            <>
                              {student.score} <span className="text-xs text-slate-400 font-bold">/ {student.totalMarks}</span>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-4 px-6 text-center text-slate-650">
                          {student.totalAttempts}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
