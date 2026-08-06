import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, AlertCircle, CheckCircle, Info, Send, FileText } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';

export default function ExamAttempt() {
  const { examCode } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const studentName = sessionStorage.getItem('studentName');
  const studentUid = sessionStorage.getItem('studentUid');

  // Gate & loading state
  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Already attempted check
  const [alreadyAttempted, setAlreadyAttempted] = useState(false);
  const [pastSubmission, setPastSubmission] = useState(null);

  // Password gate if direct link was accessed
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [gatePassword, setGatePassword] = useState('');
  const [checkingPassword, setCheckingPassword] = useState(false);
  
  // Submit Confirmation modal
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  useEffect(() => {
    fetchExamAndCheckAccess();
  }, [examCode]);

  const fetchExamAndCheckAccess = async () => {
    try {
      setLoading(true);
      setError('');

      // Fetch public exam info
      // Fetch public exam info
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
        setError('Exam not found. Please verify the code.');
        setLoading(false);
        return;
      }

      setExam(examData);

      // Check if password authorized
      const authKey = `exam_auth_${examCode}`;
      const isAuth = sessionStorage.getItem(authKey) === 'true';

      if (examData.is_protected && !isAuth) {
        setIsAuthorized(false);
        setLoading(false);
        return;
      }

      setIsAuthorized(true);

      // Check attempt eligibility
      let submissionsData = [];
      try {
        const { data, error: submissionsError } = await supabase
          .from('submissions')
          .select('*')
          .eq('student_uid', studentUid)
          .eq('exam_id', examData.id)
          .order('attempt_number', { ascending: false });

        if (submissionsError) throw submissionsError;
        submissionsData = data || [];
      } catch (err) {
        if (import.meta.env.DEV) {
          const cached = sessionStorage.getItem(`mock_submissions_${examData.id}_${studentUid}`);
          if (cached) submissionsData = JSON.parse(cached);
        }
      }

      if (submissionsData && submissionsData.length > 0) {
        const latestSubmission = submissionsData[0];
        setPastSubmission(latestSubmission);

        if (!examData.allow_multiple_attempts) {
          setAlreadyAttempted(true);
          setLoading(false);
          return;
        }
      }

      // Fetch questions
      let questionsData = [];
      try {
        const { data, error: questionsError } = await supabase
          .from('questions')
          .select('*')
          .eq('exam_id', examData.id)
          .order('order_index', { ascending: true });

        if (questionsError) throw questionsError;
        questionsData = data || [];
      } catch (err) {
        if (import.meta.env.DEV) {
          const cached = sessionStorage.getItem(`mock_questions_${examCode}`);
          if (cached) questionsData = JSON.parse(cached);
        }
        if (!questionsData || questionsData.length === 0) {
          setError('Could not fetch exam questions.');
          setLoading(false);
          return;
        }
      }

      setQuestions(questionsData);
      
      // Initialize empty answers state
      const initialAnswers = {};
      questionsData.forEach((q) => {
        initialAnswers[q.id] = '';
      });
      setAnswers(initialAnswers);

    } catch (err) {
      console.error('Error loading exam attempt details:', err);
      setError(err.message || 'Could not fetch exam questions.');
    } finally {
      setLoading(false);
    }
  };

  const handleGateSubmit = async (e) => {
    e.preventDefault();
    if (!gatePassword) return;

    try {
      setCheckingPassword(true);
      const { data: isCorrect, error: rpcError } = await supabase.rpc('check_exam_password', {
        p_exam_code: examCode,
        p_password: gatePassword
      });

      if (rpcError) throw rpcError;

      if (isCorrect) {
        sessionStorage.setItem(`exam_auth_${examCode}`, 'true');
        setIsAuthorized(true);
        // Trigger fetch of questions now that we are authorized
        fetchExamAndCheckAccess();
      } else {
        showToast('Incorrect password. Please try again.', 'error');
      }
    } catch (err) {
      console.error('Error verifying exam password:', err);
      showToast('Could not verify password.', 'error');
    } finally {
      setCheckingPassword(false);
    }
  };

  const handleAnswerSelect = (questionId, value) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: value,
    }));
  };

  // MSQ: toggle an option in the selected set
  const handleMsqToggle = (questionId, optIndex) => {
    setAnswers((prev) => {
      let current = prev[questionId] || '[]';
      let arr = [];
      try { arr = JSON.parse(current); } catch { arr = []; }
      
      if (arr.includes(optIndex)) {
        arr = arr.filter(idx => idx !== optIndex);
      } else {
        arr.push(optIndex);
        arr.sort((a, b) => a - b);
      }
      
      return { ...prev, [questionId]: JSON.stringify(arr) };
    });
  };

  const getPublicUrl = (path) => {
    if (!path) return '';
    return supabase.storage.from('exam-images').getPublicUrl(path).data.publicUrl;
  };

  // Helper to count answered questions
  const getAnsweredCount = () => {
    return Object.entries(answers).filter(([qId, val]) => {
      if (val === '' || val === undefined) return false;
      // For MSQ, check if the array has at least one selection
      const question = questions.find(q => q.id === qId);
      if (question?.question_type === 'msq') {
        try {
          const arr = JSON.parse(val);
          return Array.isArray(arr) && arr.length > 0;
        } catch { return false; }
      }
      return true;
    }).length;
  };

  const handleSubmitExam = async () => {
    try {
      setSubmitting(true);
      setShowConfirmModal(false);

      // 1. Calculate Score
      let calculatedScore = 0;
      let calculatedTotalMarks = 0;

      questions.forEach((q) => {
        const studentAns = answers[q.id];
        calculatedTotalMarks += q.marks || 1;

        if (q.question_type === 'mcq') {
          // MCQ: compare single index
          if (String(studentAns) === String(q.correct_answer)) {
            calculatedScore += q.marks || 1;
          }
        } else if (q.question_type === 'msq') {
          // MSQ: compare arrays of selected indices
          let correctArr = [];
          let studentArr = [];
          try { correctArr = JSON.parse(q.correct_answer); } catch { correctArr = []; }
          try { studentArr = JSON.parse(studentAns); } catch { studentArr = []; }
          
          // Sort both for comparison
          const sortedCorrect = [...correctArr].sort((a, b) => a - b);
          const sortedStudent = [...studentArr].sort((a, b) => a - b);
          
          if (sortedCorrect.length === sortedStudent.length && 
              sortedCorrect.every((val, idx) => val === sortedStudent[idx])) {
            calculatedScore += q.marks || 1;
          }
        } else {
          // Text questions: exact match comparison (case insensitive)
          if (q.correct_answer && String(studentAns).trim().toLowerCase() === String(q.correct_answer).trim().toLowerCase()) {
            calculatedScore += q.marks || 1;
          }
        }
      });

      // 2. Calculate Attempt Number
      let attemptNum = 1;
      let existingSubmissions = [];
      try {
        const { data, error: subError } = await supabase
          .from('submissions')
          .select('attempt_number')
          .eq('student_uid', studentUid)
          .eq('exam_id', exam.id);

        if (subError) throw subError;
        existingSubmissions = data || [];
      } catch (err) {
        if (import.meta.env.DEV) {
          const cached = sessionStorage.getItem(`mock_submissions_${exam.id}_${studentUid}`);
          if (cached) existingSubmissions = JSON.parse(cached);
        }
      }

      if (existingSubmissions && existingSubmissions.length > 0) {
        const maxAttempt = Math.max(...existingSubmissions.map(s => s.attempt_number));
        attemptNum = maxAttempt + 1;
      }

      // 3. Save submission
      const newSubmission = {
        student_uid: studentUid,
        exam_id: exam.id,
        attempt_number: attemptNum,
        score: calculatedScore,
        total_marks: calculatedTotalMarks,
        answers: answers
      };

      try {
        const { error: insertError } = await supabase
          .from('submissions')
          .insert([newSubmission]);

        if (insertError) throw insertError;
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn("Supabase unreachable. Saving attempt submission details locally in session storage.");
          const localSubs = JSON.parse(sessionStorage.getItem(`mock_submissions_${exam.id}_${studentUid}`) || '[]');
          localSubs.push({
            ...newSubmission,
            id: 'mock-sub-' + Math.random().toString(36).substring(2, 9),
            submitted_at: new Date().toISOString()
          });
          sessionStorage.setItem(`mock_submissions_${exam.id}_${studentUid}`, JSON.stringify(localSubs));
        } else {
          throw err;
        }
      }

      showToast('Exam submitted successfully.', 'success');
      navigate(`/student/exam/${examCode}/result`);
    } catch (err) {
      console.error('Error submitting exam:', err);
      showToast(err.message || 'Error occurred while saving answers.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-grow flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex-grow flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-100 shadow-sm rounded-3xl p-8 text-center">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-800">Error Loading Exam</h2>
          <p className="text-slate-500 text-sm mt-2">{error}</p>
          <button
            onClick={() => navigate('/student/panel')}
            className="mt-6 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            Back to Panel
          </button>
        </div>
      </div>
    );
  }

  // Password Gate
  if (!isAuthorized) {
    return (
      <div className="flex-grow flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-100 shadow-sm rounded-3xl p-8">
          <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mb-6 mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 text-center">Enter Exam Password</h2>
          <p className="text-slate-400 text-xs text-center mt-2 px-4 leading-relaxed">
            The exam "<strong>{exam?.title}</strong>" requires a password to access.
          </p>

          <form onSubmit={handleGateSubmit} className="mt-6 space-y-4">
            <input
              type="password"
              value={gatePassword}
              onChange={(e) => setGatePassword(e.target.value)}
              placeholder="Password"
              className="block w-full py-3 px-4 bg-slate-50 border border-slate-200 rounded-2xl text-slate-800 text-center font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              required
              disabled={checkingPassword}
              autoFocus
            />
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/student/panel')}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200/80 text-slate-650 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
                disabled={checkingPassword}
              >
                Back to Panel
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs shadow-md shadow-indigo-150 flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                disabled={checkingPassword}
              >
                {checkingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Enter Exam'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Already Attempted Screen
  if (alreadyAttempted && pastSubmission) {
    return (
      <div className="flex-grow flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-100 shadow-sm rounded-3xl p-8 text-center">
          <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-800">Already Attempted</h2>
          <p className="text-slate-500 text-sm mt-2 px-4">
            You have already completed your attempt for this exam. Multiple attempts are disabled for "<strong>{exam?.title}</strong>".
          </p>

          <div className="my-6 p-4 bg-slate-50 rounded-2xl inline-block min-w-[120px]">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Your Score</span>
            <span className="text-3xl font-extrabold text-slate-800 block mt-1">
              {pastSubmission.score} / {pastSubmission.total_marks}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <button
              onClick={() => navigate(`/student/exam/${examCode}/result`)}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs transition-colors cursor-pointer"
            >
              View Detailed Results
            </button>
            <button
              onClick={() => navigate('/student/panel')}
              className="w-full py-3 bg-slate-100 hover:bg-slate-200/80 text-slate-650 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const answeredCount = getAnsweredCount();
  const isComplete = answeredCount === questions.length;

  return (
    <div className="flex-grow flex flex-col min-h-screen pb-24">
      {/* Header Panel */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40 shadow-sm">
        <div className="max-w-4xl w-full mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/student/panel')}
              className="p-2 hover:bg-slate-50 rounded-xl text-slate-500 hover:text-slate-700 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-slate-900 line-clamp-1">{exam?.title}</h1>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                Student: {studentName}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 py-1.5 px-3 rounded-full">
              {answeredCount} of {questions.length} Answered
            </span>
          </div>
        </div>
      </header>

      {/* Main Questions List */}
      <main className="max-w-3xl w-full mx-auto px-6 py-8 flex-grow">
        {questions.length === 0 ? (
          <div className="text-center py-16 bg-white border border-slate-100 rounded-3xl p-8">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">This exam does not have any questions yet.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {questions.map((question, qIdx) => {
              const studentAnswer = answers[question.id];
              const hasImage = !!question.question_image_path;

              return (
                <div key={question.id} className="bg-white border border-slate-150 rounded-3xl p-6 md:p-8 shadow-sm">
                  <div className="flex items-start gap-4 mb-4">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center font-bold text-sm text-indigo-600 flex-shrink-0">
                      {qIdx + 1}
                    </div>
                    <div className="flex-grow">
                      <div className="flex justify-between items-start">
                        <h3 className="text-base font-bold text-slate-800 leading-relaxed">
                          {question.question_text}
                        </h3>
                        <span className="text-[10px] font-bold text-indigo-500 bg-indigo-50/50 py-1 px-2.5 rounded-full flex-shrink-0 ml-4">
                          {question.marks || 1} mark
                        </span>
                      </div>
                      
                      {/* Optional Question Image */}
                      {hasImage && (
                        <div className="mt-4 rounded-2xl overflow-hidden border border-slate-100 max-w-md bg-slate-50/20 p-2">
                          <img
                            src={getPublicUrl(question.question_image_path)}
                            alt={`Question ${qIdx + 1}`}
                            className="w-full h-auto object-contain rounded-xl max-h-64"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* MCQ Options — single select */}
                  {question.question_type === 'mcq' ? (
                    <div className="grid md:grid-cols-2 gap-4 mt-6">
                      {question.options?.map((opt, oIdx) => {
                        const isSelected = String(studentAnswer) === String(oIdx);
                        const optHasImage = !!opt.image_path;

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => handleAnswerSelect(question.id, String(oIdx))}
                            className={`flex flex-col text-left p-4 rounded-2xl border transition-all duration-200 cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-50/40 border-indigo-500 shadow-md shadow-indigo-100/30'
                                : 'bg-white border-slate-150 hover:bg-slate-50/50 hover:border-slate-350'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                                  isSelected ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
                                }`}
                              >
                                {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-white" />}
                              </div>
                              <span className="text-sm font-semibold text-slate-700 leading-tight">
                                {opt.text}
                              </span>
                            </div>

                            {/* Option image if attached */}
                            {optHasImage && (
                              <div className="mt-3 w-full rounded-xl overflow-hidden border border-slate-100/50 p-1 bg-slate-50">
                                <img
                                  src={getPublicUrl(opt.image_path)}
                                  alt={`Option ${oIdx + 1}`}
                                  className="w-full h-auto object-contain max-h-32 rounded-lg"
                                />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : question.question_type === 'msq' ? (
                    /* MSQ Options — multi select with checkboxes */
                    <div className="mt-6">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-[10px] font-bold text-indigo-500 bg-indigo-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
                          Select all that apply
                        </span>
                      </div>
                      <div className="grid md:grid-cols-2 gap-4">
                        {question.options?.map((opt, oIdx) => {
                          let selectedArr = [];
                          try { selectedArr = JSON.parse(studentAnswer || '[]'); } catch { selectedArr = []; }
                          const isSelected = selectedArr.includes(oIdx);
                          const optHasImage = !!opt.image_path;

                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => handleMsqToggle(question.id, oIdx)}
                              className={`flex flex-col text-left p-4 rounded-2xl border transition-all duration-200 cursor-pointer ${
                                isSelected
                                  ? 'bg-violet-50/40 border-violet-500 shadow-md shadow-violet-100/30'
                                  : 'bg-white border-slate-150 hover:bg-slate-50/50 hover:border-slate-350'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <div
                                  className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                                    isSelected ? 'border-violet-600 bg-violet-600' : 'border-slate-300'
                                  }`}
                                >
                                  {isSelected && (
                                    <svg className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none">
                                      <path d="M2 6L5 9L10 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                  )}
                                </div>
                                <span className="text-sm font-semibold text-slate-700 leading-tight">
                                  {opt.text}
                                </span>
                              </div>

                              {/* Option image if attached */}
                              {optHasImage && (
                                <div className="mt-3 w-full rounded-xl overflow-hidden border border-slate-100/50 p-1 bg-slate-50">
                                  <img
                                    src={getPublicUrl(opt.image_path)}
                                    alt={`Option ${oIdx + 1}`}
                                    className="w-full h-auto object-contain max-h-32 rounded-lg"
                                  />
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    /* Text input answers */
                    <div className="mt-6">
                      <textarea
                        value={studentAnswer || ''}
                        onChange={(e) => handleAnswerSelect(question.id, e.target.value)}
                        placeholder="Type your answer here..."
                        className="block w-full py-3.5 px-4 bg-slate-50/50 border border-slate-150 rounded-2xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium min-h-[100px] text-sm leading-relaxed"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Sticky Bottom Bar */}
      <footer className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 py-4 px-6 z-40 shadow-lg">
        <div className="max-w-4xl w-full mx-auto flex items-center justify-between">
          <div className="hidden sm:flex items-center gap-2 text-slate-400 text-xs font-semibold">
            <Info className="w-4 h-4 text-indigo-500" />
            {!isComplete
              ? 'Complete all questions before submitting for the best score.'
              : 'All questions answered. Ready to submit!'}
          </div>

          <button
            onClick={() => setShowConfirmModal(true)}
            className="ml-auto px-6 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-md shadow-indigo-150 flex items-center justify-center gap-2 hover-lift transition-all-custom cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Submit Exam
          </button>
        </div>
      </footer>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white border border-slate-100 shadow-2xl rounded-3xl p-8 text-center">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 mb-6 mx-auto shadow-inner">
              <Send className="w-6 h-6" />
            </div>

            <h3 className="text-xl font-bold text-slate-800">Submit Your Exam?</h3>
            
            {!isComplete && (
              <div className="mt-3 p-3 bg-amber-50 rounded-2xl flex items-center gap-2.5 text-left border border-amber-100">
                <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0" />
                <span className="text-xs text-amber-900 font-medium leading-normal">
                  You have not answered <strong>{questions.length - answeredCount}</strong> questions. Are you sure you want to proceed?
                </span>
              </div>
            )}

            <p className="text-slate-450 text-xs mt-3 px-4 leading-relaxed">
              Once submitted, you cannot change your answers. {exam?.allow_multiple_attempts ? 'You can retake this exam, but your teacher will see all attempts.' : 'No further attempts are allowed.'}
            </p>

            <div className="flex gap-3 pt-6">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200/80 text-slate-650 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
                disabled={submitting}
              >
                Go Back
              </button>
              <button
                onClick={handleSubmitExam}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs shadow-md shadow-indigo-150 flex items-center justify-center gap-2 cursor-pointer transition-colors"
                disabled={submitting}
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Yes, Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
