import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Key, HelpCircle, Save, Loader2, Check, Copy, Settings, Image as ImageIcon } from 'lucide-react';
import { supabase } from '../utils/supabase';
import { useToast } from '../context/ToastContext';
import ImageUpload from '../components/ImageUpload';

export default function CreateExam() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const teacherName = sessionStorage.getItem('teacherName');

  // Exam Meta Info
  const [title, setTitle] = useState('');
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [allowMultiple, setAllowMultiple] = useState(false);

  // Question builder state
  const [questions, setQuestions] = useState([
    {
      id: Math.random().toString(36).substring(2, 9),
      question_type: 'mcq',
      question_text: '',
      question_image_path: '',
      options: [{ text: '', image_path: '' }, { text: '', image_path: '' }],
      correct_answer: '0',
      answer_image_path: '',
      marks: 1
    }
  ]);

  const [saving, setSaving] = useState(false);
  const [createdExam, setCreatedExam] = useState(null);
  const [copied, setCopied] = useState(false);

  // Add a new question block
  const handleAddQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(2, 9),
        question_type: 'mcq',
        question_text: '',
        question_image_path: '',
        options: [{ text: '', image_path: '' }, { text: '', image_path: '' }],
        correct_answer: '0',
        answer_image_path: '',
        marks: 1
      }
    ]);
  };

  // Remove a question block
  const handleRemoveQuestion = (qId) => {
    if (questions.length === 1) {
      showToast('An exam must have at least one question.', 'warning');
      return;
    }
    setQuestions((prev) => prev.filter((q) => q.id !== qId));
  };

  const handleQuestionChange = (qId, field, value) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;

        // If toggling question type, reset options/correct answer accordingly
        if (field === 'question_type') {
          const needsOptions = value === 'mcq' || value === 'msq';
          return {
            ...q,
            [field]: value,
            options: needsOptions ? [{ text: '', image_path: '' }, { text: '', image_path: '' }] : null,
            correct_answer: value === 'mcq' ? '0' : value === 'msq' ? '[]' : '',
          };
        }

        return { ...q, [field]: value };
      })
    );
  };

  // MCQ Options Manipulation
  const handleAddOption = (qId) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        if (q.options.length >= 8) {
          showToast('Maximum 8 options allowed.', 'warning');
          return q;
        }
        return {
          ...q,
          options: [...q.options, { text: '', image_path: '' }],
        };
      })
    );
  };

  const handleRemoveOption = (qId, optIndex) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        if (q.options.length <= 2) {
          showToast('A question must have at least 2 options.', 'warning');
          return q;
        }
        
        const newOptions = q.options.filter((_, idx) => idx !== optIndex);
        
        // Adjust correct answer index(es) if necessary
        let correct = q.correct_answer;
        if (q.question_type === 'msq') {
          // MSQ: correct_answer is a JSON array of indices
          let correctArr = [];
          try { correctArr = JSON.parse(correct); } catch { correctArr = []; }
          correctArr = correctArr
            .filter(idx => idx !== optIndex)
            .map(idx => idx > optIndex ? idx - 1 : idx);
          correct = JSON.stringify(correctArr);
        } else {
          // MCQ: single index
          if (Number(correct) === optIndex) {
            correct = '0';
          } else if (Number(correct) > optIndex) {
            correct = String(Number(correct) - 1);
          }
        }

        return {
          ...q,
          options: newOptions,
          correct_answer: correct,
        };
      })
    );
  };

  // MSQ correct answer toggle (checkbox-based)
  const handleMsqCorrectToggle = (qId, optIndex) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        let correctArr = [];
        try { correctArr = JSON.parse(q.correct_answer); } catch { correctArr = []; }
        
        if (correctArr.includes(optIndex)) {
          correctArr = correctArr.filter(idx => idx !== optIndex);
        } else {
          correctArr.push(optIndex);
          correctArr.sort((a, b) => a - b);
        }
        
        return { ...q, correct_answer: JSON.stringify(correctArr) };
      })
    );
  };

  const handleOptionTextChange = (qId, optIndex, value) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const newOptions = q.options.map((opt, idx) => {
          if (idx !== optIndex) return opt;
          return { ...opt, text: value };
        });
        return { ...q, options: newOptions };
      })
    );
  };

  const handleOptionImageChange = (qId, optIndex, path) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const newOptions = q.options.map((opt, idx) => {
          if (idx !== optIndex) return opt;
          return { ...opt, image_path: path };
        });
        return { ...q, options: newOptions };
      })
    );
  };

  // Helper to generate exam code
  const generateExamCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Omit confusing letters like I, O, 0, 1
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const handleSaveExam = async (e) => {
    e.preventDefault();

    if (!title.trim()) {
      showToast('Please enter an exam title.', 'warning');
      return;
    }

    if (usePassword && !password.trim()) {
      showToast('Please enter an exam password or disable password protection.', 'warning');
      return;
    }

    // Validate questions
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question_text.trim()) {
        showToast(`Please enter text for Question #${i + 1}`, 'warning');
        return;
      }

      if (q.question_type === 'mcq' || q.question_type === 'msq') {
        for (let j = 0; j < q.options.length; j++) {
          if (!q.options[j].text.trim()) {
            showToast(`Please enter text for Option #${j + 1} of Question #${i + 1}`, 'warning');
            return;
          }
        }
        // MSQ must have at least one correct answer selected
        if (q.question_type === 'msq') {
          let correctArr = [];
          try { correctArr = JSON.parse(q.correct_answer); } catch { correctArr = []; }
          if (correctArr.length === 0) {
            showToast(`Please select at least one correct answer for Question #${i + 1}`, 'warning');
            return;
          }
        }
      }
    }

    try {
      setSaving(true);

      // 1. Generate unique code
      let examCode = generateExamCode();
      let isUnique = false;
      let checkAttempts = 0;

      try {
        while (!isUnique && checkAttempts < 10) {
          const { data, error } = await supabase
            .from('exams')
            .select('exam_code')
            .eq('exam_code', examCode)
            .maybeSingle();

          if (error) throw error;

          if (!data) {
            isUnique = true;
          } else {
            examCode = generateExamCode();
            checkAttempts++;
          }
        }
      } catch (err) {
        if (import.meta.env.DEV) {
          isUnique = true;
        } else {
          throw err;
        }
      }

      // 2. Insert Exam
      const examRow = {
        id: 'mock-exam-id-' + Math.random().toString(36).substring(2, 9),
        exam_code: examCode,
        teacher_name: teacherName,
        title: title.trim(),
        exam_password: usePassword ? password.trim() : null,
        allow_multiple_attempts: allowMultiple,
        created_at: new Date().toISOString()
      };

      let newExam = null;
      try {
        const { data, error: examError } = await supabase
          .from('exams')
          .insert([{
            exam_code: examRow.exam_code,
            teacher_name: examRow.teacher_name,
            title: examRow.title,
            exam_password: examRow.exam_password,
            allow_multiple_attempts: examRow.allow_multiple_attempts
          }])
          .select()
          .single();

        if (examError) throw examError;
        newExam = data;
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn("Supabase insert exam failed. Falling back to local storage.");
          newExam = examRow;
        } else {
          throw err;
        }
      }

      // 3. Insert Questions in bulk
      const questionRows = questions.map((q, idx) => ({
        exam_id: newExam.id,
        question_type: q.question_type,
        question_text: q.question_text.trim(),
        question_image_path: q.question_image_path || null,
        options: q.options || null,
        correct_answer: q.correct_answer,
        answer_image_path: q.answer_image_path || null,
        marks: Number(q.marks) || 1,
        order_index: idx
      }));

      try {
        const { error: questionsError } = await supabase
          .from('questions')
          .insert(questionRows);

        if (questionsError) throw questionsError;
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn("Supabase insert questions failed. Falling back to local storage.");
          const publicExam = {
            id: newExam.id,
            exam_code: newExam.exam_code,
            title: newExam.title,
            allow_multiple_attempts: newExam.allow_multiple_attempts,
            is_protected: !!newExam.exam_password,
            created_at: newExam.created_at
          };

          sessionStorage.setItem(`mock_exam_${newExam.exam_code}`, JSON.stringify(publicExam));
          sessionStorage.setItem(`mock_questions_${newExam.exam_code}`, JSON.stringify(
            questionRows.map((q, i) => ({ ...q, id: `mock-q-${i}` }))
          ));

          const teacherExams = JSON.parse(sessionStorage.getItem('mock_teacher_exams') || '[]');
          teacherExams.push(newExam);
          sessionStorage.setItem('mock_teacher_exams', JSON.stringify(teacherExams));
        } else {
          throw err;
        }
      }

      setCreatedExam(newExam);
      showToast('Exam created successfully!', 'success');

    } catch (error) {
      console.error('Error saving exam:', error);
      showToast(error.message || 'Could not save exam details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyCode = () => {
    if (!createdExam) return;
    navigator.clipboard.writeText(createdExam.exam_code);
    setCopied(true);
    showToast('Exam code copied!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  // Show Success Screen if exam was created
  if (createdExam) {
    return (
      <div className="flex-grow flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-slate-100 shadow-2xl rounded-3xl p-8 text-center animate-in scale-in duration-200">
          <div className="w-16 h-16 bg-teal-50 rounded-2xl flex items-center justify-center text-teal-650 mb-6 mx-auto shadow-inner">
            <Check className="w-8 h-8" />
          </div>

          <h2 className="text-2xl font-black text-slate-800">Exam Created!</h2>
          <p className="text-slate-400 text-sm mt-2 px-4 leading-relaxed">
            Your exam "<strong>{createdExam.title}</strong>" is now live. Share the code with your students.
          </p>

          <div className="my-8 p-6 bg-slate-50 border border-slate-100 rounded-3xl relative">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Exam Share Code</span>
            <span className="text-4xl font-mono font-black text-indigo-600 block mt-2 select-all tracking-wider">
              {createdExam.exam_code}
            </span>
            
            <button
              onClick={handleCopyCode}
              className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-indigo-600 bg-white hover:bg-slate-50 border border-slate-150 px-4 py-2 rounded-2xl transition-all cursor-pointer shadow-sm"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-500" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy Code
                </>
              )}
            </button>
          </div>

          {usePassword && (
            <p className="text-amber-600 bg-amber-50/50 border border-amber-100 rounded-2xl p-4 text-xs font-medium max-w-sm mx-auto mb-6 text-center leading-relaxed">
              <strong>Reminder:</strong> This exam requires password <strong>"{password}"</strong>. Make sure students have it!
            </p>
          )}

          <div className="flex gap-4">
            <button
              onClick={() => navigate('/teacher/panel')}
              className="flex-1 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-650 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
            >
              Back to Dashboard
            </button>
            <button
              onClick={() => {
                // Reset state to create another exam
                setTitle('');
                setUsePassword(false);
                setPassword('');
                setAllowMultiple(false);
                setQuestions([
                  {
                    id: Math.random().toString(36).substring(2, 9),
                    question_type: 'mcq',
                    question_text: '',
                    question_image_path: '',
                    options: [{ text: '', image_path: '' }, { text: '', image_path: '' }],
                    correct_answer: '0',
                    answer_image_path: '',
                    marks: 1
                  }
                ]);
                setCreatedExam(null);
              }}
              className="flex-1 py-3.5 bg-teal-650 hover:bg-teal-700 text-white font-bold rounded-2xl text-xs shadow-md shadow-teal-150 transition-colors cursor-pointer"
            >
              Create Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-grow flex flex-col pb-24">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40 shadow-sm">
        <div className="max-w-5xl w-full mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/teacher/panel"
              className="p-2 hover:bg-slate-50 rounded-xl text-slate-500 hover:text-slate-750 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Create New Exam</h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">
                Teacher Space
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Settings & Question Builder */}
      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-grow space-y-6">
        <form onSubmit={handleSaveExam} className="space-y-6">
          {/* Settings Section Card */}
          <div className="bg-white border border-slate-150 rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2 pb-3 border-b border-slate-50">
              <Settings className="w-4 h-4 text-teal-650" />
              General Settings
            </h3>
            
            <div className="grid md:grid-cols-2 gap-6">
              {/* Exam Title */}
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Exam Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Final Mathematics Evaluation"
                  className="block w-full py-3 px-4 bg-slate-50/50 border border-slate-150 rounded-2xl text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all placeholder:text-slate-400"
                  required
                />
              </div>

              {/* Toggles */}
              <div className="space-y-4">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Access Controls
                </label>
                
                {/* Password Protection Toggle */}
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={usePassword}
                    onChange={(e) => setUsePassword(e.target.checked)}
                    className="w-4.5 h-4.5 rounded border-slate-350 text-teal-650 focus:ring-teal-500/20 focus:ring-2 accent-teal-655"
                  />
                  <div>
                    <span className="text-sm font-semibold text-slate-700 block">Password Protect Exam</span>
                    <span className="text-[10px] text-slate-400 block font-medium">Students will need this password to enter</span>
                  </div>
                </label>

                {/* Password field shown if active */}
                {usePassword && (
                  <div className="pl-7 space-y-1.5 animate-in slide-in-from-top-3 duration-250">
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Access Password (e.g. MATH2026)"
                      className="block w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all uppercase"
                      required={usePassword}
                    />
                  </div>
                )}
              </div>

              {/* Multiple Attempts Toggle */}
              <div className="space-y-4">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Submission Settings
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowMultiple}
                    onChange={(e) => setAllowMultiple(e.target.checked)}
                    className="w-4.5 h-4.5 rounded border-slate-350 text-teal-650 focus:ring-teal-500/20 focus:ring-2 accent-teal-655"
                  />
                  <div>
                    <span className="text-sm font-semibold text-slate-700 block">Allow Multiple Attempts</span>
                    <span className="text-[10px] text-slate-400 block font-medium">Students can retake the exam multiple times</span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Question Builder Section */}
          <div className="space-y-6">
            <h3 className="text-lg font-bold text-slate-800">Questions</h3>

            {questions.map((question, qIdx) => (
              <div key={question.id} className="bg-white border border-slate-150 rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm relative group">
                
                {/* Delete Button */}
                <button
                  type="button"
                  onClick={() => handleRemoveQuestion(question.id)}
                  className="absolute top-3 right-3 sm:top-6 sm:right-6 p-1.5 sm:p-2 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded-lg sm:rounded-xl transition-colors cursor-pointer z-10"
                  title="Delete question"
                >
                  <Trash2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                </button>

                <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 mb-6">
                  <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center font-bold text-sm text-teal-600 flex-shrink-0">
                    {qIdx + 1}
                  </div>
                  
                  <div className="flex-grow space-y-4 pr-8 sm:pr-10">
                    <div className="flex flex-row gap-3 sm:gap-4">
                      {/* Question Type Selector */}
                      <div className="flex-grow flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Type</label>
                        <select
                          value={question.question_type}
                          onChange={(e) => handleQuestionChange(question.id, 'question_type', e.target.value)}
                          className="bg-slate-50 border border-slate-150 border-r-8 border-r-transparent rounded-xl py-2 px-3 text-xs font-bold text-slate-750 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all cursor-pointer"
                        >
                          <option value="mcq">Multiple Choice (Single)</option>
                          <option value="msq">Multiple Select (Multi)</option>
                          <option value="text">Open Text</option>
                        </select>
                      </div>

                      {/* Marks Weight */}
                      <div className="w-20 sm:w-24 flex flex-col gap-1 flex-shrink-0">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Marks</label>
                        <input
                          type="number"
                          value={question.marks}
                          min={1}
                          max={50}
                          onChange={(e) => handleQuestionChange(question.id, 'marks', e.target.value)}
                          className="bg-slate-50 border border-slate-150 rounded-xl py-2 px-3 text-xs font-bold text-slate-750 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                        />
                      </div>
                    </div>

                    {/* Question text textarea */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Question Prompt</label>
                      <textarea
                        value={question.question_text}
                        onChange={(e) => handleQuestionChange(question.id, 'question_text', e.target.value)}
                        placeholder="Type the question content here..."
                        className="block w-full py-3 px-4 bg-slate-50 border border-slate-150 rounded-2xl text-slate-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all min-h-[80px]"
                        required
                      />
                    </div>

                    {/* Question Image Attachment */}
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Question Image (Optional)</label>
                      <ImageUpload
                        onUploadComplete={(path) => handleQuestionChange(question.id, 'question_image_path', path)}
                        initialPath={question.question_image_path}
                        label="Attach Question Image"
                      />
                    </div>
                  </div>
                </div>

                {/* Sub-inputs based on question type */}
                {(question.question_type === 'mcq' || question.question_type === 'msq') ? (
                  /* MCQ/MSQ Options Builder */
                  <div className="border-t border-slate-50 pt-6 mt-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Answer Options</h4>
                        {question.question_type === 'msq' && (
                          <p className="text-[10px] text-indigo-500 font-medium mt-1">Select all correct answers (checkboxes)</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddOption(question.id)}
                        disabled={question.options.length >= 8}
                        className="text-xs font-bold text-teal-650 hover:text-teal-700 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                      >
                        <Plus className="w-4 h-4" /> Add Option
                      </button>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-6">
                      {question.options.map((opt, oIdx) => {
                        const isMsq = question.question_type === 'msq';
                        let isCorrect;
                        if (isMsq) {
                          let correctArr = [];
                          try { correctArr = JSON.parse(question.correct_answer); } catch { correctArr = []; }
                          isCorrect = correctArr.includes(oIdx);
                        } else {
                          isCorrect = String(question.correct_answer) === String(oIdx);
                        }

                        return (
                          <div
                            key={oIdx}
                            className={`p-4 border rounded-2xl flex flex-col gap-3 relative transition-all ${
                              isCorrect ? 'border-teal-500 bg-teal-50/10' : 'border-slate-150'
                            }`}
                          >
                            {/* Option delete button (only if > 2 options) */}
                            {question.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveOption(question.id, oIdx)}
                                className="absolute top-2 right-2 text-slate-400 hover:text-rose-500 p-1 hover:bg-slate-50 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}

                            {/* Radio/Checkbox selector for correct option(s) */}
                            <label className="flex items-center gap-2.5 cursor-pointer">
                              {isMsq ? (
                                <input
                                  type="checkbox"
                                  checked={isCorrect}
                                  onChange={() => handleMsqCorrectToggle(question.id, oIdx)}
                                  className="w-4 h-4 rounded border-slate-300 text-teal-650 focus:ring-teal-500/20 focus:ring-2 accent-teal-600"
                                />
                              ) : (
                                <input
                                  type="radio"
                                  name={`correct-${question.id}`}
                                  checked={isCorrect}
                                  onChange={() => handleQuestionChange(question.id, 'correct_answer', String(oIdx))}
                                  className="w-4 h-4 border-slate-300 text-teal-650 focus:ring-teal-500/20 focus:ring-2 accent-teal-600"
                                />
                              )}
                              <span className="text-xs font-bold text-slate-650">
                                Option {oIdx + 1} {isCorrect && <span className="text-teal-600">({isMsq ? 'Correct' : 'Correct Answer'})</span>}
                              </span>
                            </label>

                            {/* Option text */}
                            <input
                              type="text"
                              value={opt.text}
                              onChange={(e) => handleOptionTextChange(question.id, oIdx, e.target.value)}
                              placeholder={`Option ${oIdx + 1} text`}
                              className="block w-full py-2 px-3 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                              required
                            />

                            {/* Option image */}
                            <div className="scale-90 origin-top-left -mb-4">
                              <ImageUpload
                                onUploadComplete={(path) => handleOptionImageChange(question.id, oIdx, path)}
                                initialPath={opt.image_path}
                                label="Option Image"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* Open Text Reference Answer Builder */
                  <div className="border-t border-slate-50 pt-6 mt-6 space-y-4">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reference Answer (For grading reference)</h4>
                    
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wide">Key Matching Words / Text</label>
                      <input
                        type="text"
                        value={question.correct_answer || ''}
                        onChange={(e) => handleQuestionChange(question.id, 'correct_answer', e.target.value)}
                        placeholder="e.g. Photosynthesis"
                        className="block w-full py-2.5 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                      />
                      <span className="text-[10px] text-slate-400">
                        For auto-grading, student answers matching this text (case insensitive) will be marked correct.
                      </span>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wide">Reference Image / Guide (Optional)</label>
                      <ImageUpload
                        onUploadComplete={(path) => handleQuestionChange(question.id, 'answer_image_path', path)}
                        initialPath={question.answer_image_path}
                        label="Attach Reference Solution"
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add Question Button */}
          <button
            type="button"
            onClick={handleAddQuestion}
            className="w-full py-4 border-2 border-dashed border-slate-200 rounded-3xl hover:border-teal-500 hover:bg-teal-50/10 hover:text-teal-650 text-slate-400 font-bold transition-all text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-5 h-5" /> Add Another Question
          </button>

          {/* Sticky Bottom Actions Bar */}
          <footer className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 py-3 sm:py-4 px-4 sm:px-6 z-40 shadow-lg">
            <div className="max-w-4xl w-full mx-auto flex items-center justify-between">
              <span className="hidden sm:inline text-xs text-slate-400 font-semibold">
                Exam contains <strong>{questions.length}</strong> questions
              </span>

              <button
                type="submit"
                disabled={saving}
                className="ml-auto w-full sm:w-auto px-5 sm:px-6 py-3 sm:py-3.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-2xl shadow-md shadow-teal-150 flex items-center justify-center gap-2 hover-lift transition-all-custom cursor-pointer disabled:opacity-50 text-xs sm:text-sm"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span className="hidden sm:inline">Save and Publish Exam</span>
                <span className="sm:hidden">Save Exam</span>
              </button>
            </div>
          </footer>
        </form>
      </main>
    </div>
  );
}
