import React, { useState, useEffect, useContext } from 'react';
import { Play, CheckCircle, Circle, ChevronLeft, Menu, FileText, Download, Sparkles, Award, Star, Share2, Lock, ClipboardList, Upload } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './CoursePlayer.css';

export default function CoursePlayer() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useContext(AuthContext);
    const toast = useToast();
    const token = user?.token;

    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [activeLesson, setActiveLesson] = useState(null);
    const [course, setCourse] = useState(null);
    const [curriculum, setCurriculum] = useState([]);
    const [enrollment, setEnrollment] = useState(null);
    const [loading, setLoading] = useState(true);
    const [certLoading, setCertLoading] = useState(false);

    // Assignment state
    const [showSubForm, setShowSubForm] = useState(false);
    const [subText, setSubText] = useState('');
    const [subFile, setSubFile] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [justSubmittedAssignment, setJustSubmittedAssignment] = useState(false);
    const [showCompletionModal, setShowCompletionModal] = useState(false);
    const [showLessonModal, setShowLessonModal] = useState(false);

    const parseVideoUrl = (url) => {
        if (!url) return { type: 'none', src: null };
        url = url.trim();
        let match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (match) return { type: 'youtube', src: `https://www.youtube.com/embed/${match[1]}?autoplay=1&rel=0` };
        match = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
        if (match) return { type: 'vimeo', src: `https://player.vimeo.com/video/${match[1]}?autoplay=1` };
        return { type: 'direct', src: url };
    };

    const getFlattenedCurriculum = (curr) => {
        const flat = [];
        // Sort sections first to be safe
        const sortedSections = [...curr].sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
        
        sortedSections.forEach(section => {
            const sectionItems = [
                ...(section.lessons || []).map(l => ({ ...l, isQuiz: false, isAssignment: false })),
                ...(section.quizzes || []).map(q => ({ ...q, isQuiz: true, isAssignment: false })),
                ...(section.assignments || []).map(a => ({ ...a, isQuiz: false, isAssignment: true }))
            ].sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
            
            sectionItems.forEach(item => {
                flat.push({ ...item, sectionId: section.id });
            });
        });
        return flat;
    };

    const [quizData, setQuizData] = useState(null);
    const [selectedAnswers, setSelectedAnswers] = useState({});
    const [quizResult, setQuizResult] = useState(null);

    useEffect(() => {
        const fetchCourseData = async () => {
            try {
                const res = await api.get(`/learn/${id}`);
                const data = res.data;
                setCourse(data.course);
                setCurriculum(data.curriculum || []);
                setEnrollment(data.enrollment || { progress_percentage: 0 });
                if (data.curriculum && data.curriculum.length > 0) {
                    const flattened = getFlattenedCurriculum(data.curriculum);
                    if (flattened.length > 0) {
                        const firstIncomplete = flattened.find(item => !item.completed) || flattened[0];
                        setActiveLesson(firstIncomplete);
                    }
                }
            } catch (err) {
                console.error('Failed to fetch', err);
            } finally {
                setLoading(false);
            }
        };
        if (token && id) fetchCourseData();
    }, [id, token, user]);

    const toggleLessonComplete = async (lessonId, quizScore, quizTotal) => {
        if (!lessonId) return;
        try {
            const body = {};
            if (quizScore !== undefined) { body.score = quizScore; body.total = quizTotal; }
            const res = await api.post(`/learn/${id}/progress/${lessonId}`, body);
            const updatedCurriculum = curriculum.map(section => ({
                ...section,
                lessons: section.lessons ? section.lessons.map(l => l.id === lessonId ? { ...l, completed: true } : l) : [],
                quizzes: section.quizzes ? section.quizzes.map(q => q.id === lessonId ? { ...q, completed: true } : q) : []
            }));
            setCurriculum(updatedCurriculum);
            setEnrollment({ ...enrollment, progress_percentage: res.data.progress });
            if (activeLesson?.id === lessonId) setActiveLesson({ ...activeLesson, completed: true });
            const flattened = getFlattenedCurriculum(updatedCurriculum);
            const currentIndex = flattened.findIndex(item => item.id === lessonId);
            if (currentIndex !== -1 && currentIndex < flattened.length - 1) {
                const nextItem = flattened[currentIndex + 1];
                if (quizScore === undefined) {
                    setShowLessonModal(true);
                }
                setTimeout(() => {
                    setActiveLesson(nextItem);
                    setShowLessonModal(false);
                }, quizScore !== undefined ? 2000 : 2500);
            }
            if (res.data.progress === 100) {
                toast.success('🎉 Course completed! Claim your certificate!');
                setTimeout(() => setShowCompletionModal(true), 1500);
            }
        } catch (err) {
            console.error('Error marking lesson complete', err);
        }
    };

    useEffect(() => {
        if (activeLesson && activeLesson.isQuiz) {
            let foundQuiz = null;
            curriculum.forEach(section => {
                const match = section.quizzes?.find(q => q.id === activeLesson.id);
                if (match) foundQuiz = match;
            });
            if (foundQuiz) {
                setQuizData({
                    title: foundQuiz.title,
                    questions: Array.isArray(foundQuiz.questions) ? foundQuiz.questions.map(q => ({
                        question_text: q.question_text,
                        correct_answer: q.correct_answer,
                        options: q.options || []
                    })) : []
                });
                setSelectedAnswers({});
                
                // If quiz already completed AND score > 0, show result. 
                // If score is 0, allow them to re-attempt (fix grading issues)
                if (foundQuiz.completed && foundQuiz.quiz_score !== null && foundQuiz.quiz_score > 0) {
                    setQuizResult({ score: foundQuiz.quiz_score, total: foundQuiz.quiz_total });
                } else {
                    setQuizResult(null);
                }
            }
        } else {
            setQuizData(null);
        }
    }, [activeLesson, curriculum]);

    const isCorrectAnswer = (question, selectedValue) => {
        if (!selectedValue) return false;
        const studentAns = selectedValue.toString().trim().toLowerCase();
        const correctAnsText = (question.correct_answer || '').toString().trim().toLowerCase();
        
        // 1. Direct text match (for True/False or direct text answers)
        if (studentAns === correctAnsText) return true;
        
        // 2. Index match (for Multiple Choice questions where index is stored)
        const correctIdx = parseInt(question.correct_answer);
        if (!isNaN(correctIdx) && question.options && question.options[correctIdx]) {
            const optionAtIdx = question.options[correctIdx].toString().trim().toLowerCase();
            if (studentAns === optionAtIdx) return true;
        }
        
        return false;
    };

    const handleQuizSubmit = () => {
        if (!quizData) return;
        let correct = 0;
        quizData.questions.forEach((q, idx) => {
            if (isCorrectAnswer(q, selectedAnswers[idx])) {
                correct++;
            }
        });
        const total = quizData.questions.length;
        setQuizResult({ score: correct, total });
        if (activeLesson) toggleLessonComplete(activeLesson.id, correct, total);
    };

    const handleDownloadCertificate = async () => {
        if (enrollment?.progress_percentage < 100) return;
        setCertLoading(true);
        try {
            const res = await api.post(`/learn/${id}/certificate`);
            navigate(`/certificate/${res.data.certificate_code}`);
        } catch (err) {
            console.error('Error getting certificate', err);
            toast.error('Could not generate certificate.');
        } finally {
            setCertLoading(false);
        }
    };

    const handleAssignmentSubmit = async () => {
        if (!activeLesson || !id) return;
        if (!subText.trim() && !subFile) {
            toast.warning('Please provide either a written response or upload a file.');
            return;
        }

        setSubmitting(true);
        try {
            let fileUrl = null;
            if (subFile) {
                setUploading(true);
                const formData = new FormData();
                formData.append('file', subFile);
                const uploadRes = await api.post('/upload', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                fileUrl = uploadRes.data.fileUrl;
                setUploading(false);
            }

            await api.post(`/learn/${id}/assignment/${activeLesson.id}/submit`, {
                submissionText: subText,
                fileUrl: fileUrl
            });

            toast.success('Assignment submitted successfully!');
            
            // Update local state
            const updatedCurriculum = curriculum.map(section => ({
                ...section,
                assignments: section.assignments?.map(a => a.id === activeLesson.id ? { 
                    ...a, 
                    submission: { status: 'Pending', submitted_at: new Date() } 
                } : a)
            }));
            setCurriculum(updatedCurriculum);
            
            setShowSubForm(false);
            setJustSubmittedAssignment(true);
            setSubText('');
            setSubFile(null);
        } catch (err) {
            console.error('Submission error:', err);
            toast.error('Failed to submit assignment.');
        } finally {
            setSubmitting(false);
            setUploading(false);
        }
    };

    if (loading) return (
        <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:'#0F172A', color:'white', flexDirection:'column', gap:'1rem' }}>
            <div style={{ width:40, height:40, border:'3px solid #6C4CF1', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
            <p style={{ fontWeight:700 }}>Loading course...</p>
        </div>
    );

    if (!course) return <div style={{ padding:'4rem', textAlign:'center', color:'white', background:'#0F172A', minHeight:'100vh' }}>Course not found.</div>;

    const progressPercentage = enrollment?.progress_percentage || 0;

    const renderLessonModal = () => {
        if (!showLessonModal) return null;
        return (
            <div className="cp-lesson-overlay">
                <div className="cp-lesson-card">
                    <div className="cp-lesson-check">
                        <CheckCircle size={40} />
                    </div>
                    <h3 className="cp-lesson-title">Lesson Completed!</h3>
                    <p className="cp-lesson-text">Great job! Moving to the next part of your journey...</p>
                    <div className="cp-lesson-progress-loader">
                        <div className="cp-loader-fill"></div>
                    </div>
                </div>
            </div>
        );
    };

    const renderCompletionModal = () => {
        if (!showCompletionModal) return null;
        return (
            <div className="cp-completion-overlay">
                <div className="cp-completion-card">
                    <div className="cp-completion-icon">
                        <Award size={48} />
                    </div>
                    <h2 className="cp-completion-title">Congratulations!</h2>
                    <p className="cp-completion-text">
                        You have successfully mastered <strong>{course.title}</strong>. 
                        Your dedication has paid off!
                    </p>
                    <div className="cp-completion-actions">
                        <button 
                            className="cp-completion-btn primary" 
                            onClick={handleDownloadCertificate}
                            disabled={certLoading}
                        >
                            {certLoading ? 'Generating...' : <><Award size={18} /> View Certificate</>}
                        </button>
                        <button 
                            className="cp-completion-btn secondary" 
                            onClick={() => navigate('/dashboard')}
                        >
                            Go to Dashboard
                        </button>
                    </div>
                    <button className="cp-completion-close" onClick={() => setShowCompletionModal(false)}>×</button>
                </div>
            </div>
        );
    };

    return (
        <div className="cp-page">
            {/* ── HEADER ── */}
            <header className="cp-header">
                <div className="cp-header-left">
                    <button className="cp-back-btn" onClick={() => navigate('/dashboard')}>
                        <ChevronLeft size={20} />
                    </button>
                    <div className="cp-header-divider" />
                    <div>
                        <h1 className="cp-course-title">{course.title}</h1>
                        <div className="cp-header-sub">
                            <Sparkles size={11} style={{ color: '#22D3EE' }} />
                            <span>Soft Skills Mastery</span>
                        </div>
                    </div>
                </div>
                <div className="cp-header-right">
                    <div className="cp-progress-wrap">
                        <span className="cp-progress-label">{progressPercentage}% Mastery</span>
                        <div className="cp-progress-bar">
                            <div className="cp-progress-fill" style={{ width: `${progressPercentage}%` }} />
                        </div>
                    </div>
                    <button className="cp-menu-btn" onClick={() => setSidebarOpen(v => !v)} title="Toggle Curriculum">
                        <Menu size={18} />
                    </button>
                </div>
            </header>

            {/* ── BODY ── */}
            <div className="cp-body">

                {/* ── MAIN ── */}
                <main className="cp-main">

                    {activeLesson?.isQuiz ? (
                        /* QUIZ VIEW */
                        <div className="cp-quiz-scroll">
                            {quizData ? (
                                <div className="cp-quiz-inner">
                                    <div className="cp-quiz-header">
                                        <div className="cp-quiz-icon"><FileText size={18} /></div>
                                        <h2 className="cp-quiz-title">{quizData.title}</h2>
                                    </div>

                                    {quizData.questions.map((q, qIdx) => (
                                        <div key={qIdx} className="cp-quiz-question">
                                            <p className="cp-quiz-q-text">{qIdx + 1}. {q.question_text}</p>
                                            <div className="cp-options-list">
                                                {q.options.map((opt, oIdx) => (
                                                    <label
                                                        key={oIdx}
                                                        className={`cp-option ${selectedAnswers[qIdx] === opt ? 'selected' : ''} ${quizResult && isCorrectAnswer(q, opt) ? 'correct' : ''}`}
                                                    >
                                                        <input
                                                            type="radio"
                                                            name={`q-${qIdx}`}
                                                            value={opt}
                                                            onChange={() => !quizResult && setSelectedAnswers(prev => ({ ...prev, [qIdx]: opt }))}
                                                            disabled={!!quizResult}
                                                            style={{ display: 'none' }}
                                                        />
                                                        <div className={`cp-radio ${selectedAnswers[qIdx] === opt ? 'active' : ''}`}>
                                                            {selectedAnswers[qIdx] === opt && <div className="cp-radio-inner" />}
                                                        </div>
                                                        <span>{opt}</span>
                                                        {quizResult && isCorrectAnswer(q, opt) && <CheckCircle size={15} style={{ marginLeft:'auto', color:'#22C55E', flexShrink:0 }} />}
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    ))}

                                    {quizResult ? (
                                        <div className="cp-result-card">
                                            <Award size={36} />
                                            <h3 className="cp-result-score">{quizResult.score} / {quizResult.total}</h3>
                                            <p>Knowledge integrated successfully!</p>
                                            <button className="cp-btn-next" onClick={() => {
                                                const flat = getFlattenedCurriculum(curriculum);
                                                const idx = flat.findIndex(f => f.id === activeLesson.id && f.isQuiz === activeLesson.isQuiz && f.isAssignment === activeLesson.isAssignment);
                                                if (idx < flat.length - 1) setActiveLesson(flat[idx + 1]);
                                            }}>
                                                Next Lesson →
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            className="cp-btn-submit"
                                            onClick={handleQuizSubmit}
                                            disabled={Object.keys(selectedAnswers).length < quizData.questions.length}
                                        >
                                            Submit Assessment
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div style={{ display:'flex', alignItems:'center', justifyContent:'center', flex:1, color:'rgba(255,255,255,0.2)' }}>Loading quiz...</div>
                            )}
                        </div>
                    ) : activeLesson?.isAssignment ? (
                        /* ASSIGNMENT VIEW */
                        <div className="cp-quiz-scroll">
                            <div className="cp-quiz-inner">
                                <div className="cp-quiz-header">
                                    <div className="cp-quiz-icon"><ClipboardList size={18} /></div>
                                    <h2 className="cp-quiz-title">{activeLesson.title}</h2>
                                </div>
                                <div className="cp-quiz-description" style={{ color: 'rgba(255,255,255,0.7)', lineHeight: '1.6', marginBottom: '2rem' }}>
                                    {activeLesson.content || 'No instructions provided.'}
                                </div>
                                <div className="cp-result-card" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>
                                    {justSubmittedAssignment ? (
                                        <div style={{ animation: 'bounceIn 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55)', padding: '1rem' }}>
                                            <div style={{ background: 'rgba(34, 197, 94, 0.2)', width: 64, height: 64, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: '#22C55E' }}>
                                                <CheckCircle size={32} />
                                            </div>
                                            <h3 style={{ fontSize: '1.8rem', fontWeight: 900, marginBottom: '0.5rem' }}>Submission Sent!</h3>
                                            <p style={{ color: 'rgba(255,255,255,0.6)', marginBottom: '1.5rem' }}>Your assignment has been uploaded successfully and is now awaiting instructor review.</p>
                                            <button className="cp-btn-next" onClick={() => {
                                                setJustSubmittedAssignment(false);
                                                const flat = getFlattenedCurriculum(curriculum);
                                                const idx = flat.findIndex(f => f.id === activeLesson.id && f.isAssignment);
                                                if (idx < flat.length - 1) setActiveLesson(flat[idx + 1]);
                                            }}>
                                                Continue to Next Lesson →
                                            </button>
                                        </div>
                                    ) : activeLesson.submission ? (
                                        <>
                                            <h4 style={{ color: '#fff', marginBottom: '0.5rem' }}>Status: {activeLesson.submission.status}</h4>
                                            {activeLesson.submission.status === 'Graded' ? (
                                                <div style={{ textAlign: 'center' }}>
                                                    <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#22C55E' }}>
                                                        {activeLesson.submission.score} / {activeLesson.total_points}
                                                    </div>
                                                    <p style={{ color: 'rgba(255,255,255,0.6)', marginTop: '0.5rem' }}>Feedback: {activeLesson.submission.feedback || 'No feedback provided.'}</p>
                                                </div>
                                            ) : (
                                                <div style={{ textAlign: 'center' }}>
                                                    <p style={{ color: 'rgba(255,255,255,0.5)' }}>Your submission is awaiting review.</p>
                                                    <button className="cp-btn-next" style={{ background: 'rgba(255,255,255,0.1)', color: 'white' }} onClick={() => {
                                                        const flat = getFlattenedCurriculum(curriculum);
                                                        const idx = flat.findIndex(f => f.id === activeLesson.id && f.isAssignment);
                                                        if (idx < flat.length - 1) setActiveLesson(flat[idx + 1]);
                                                    }}>
                                                        Move to Next Lesson →
                                                    </button>
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div style={{ textAlign: 'center' }}>
                                            <p style={{ color: 'rgba(255,255,255,0.6)', marginBottom: '1rem' }}>Submit your work to complete this assignment.</p>
                                            
                                            {!showSubForm ? (
                                                <button className="cp-btn-submit" onClick={() => setShowSubForm(true)}>
                                                    Open Submission Form
                                                </button>
                                            ) : (
                                                <div className="cp-submission-form">
                                                    <div className="cp-form-group">
                                                        <label className="cp-form-label">Method 1: Type your response</label>
                                                        <textarea 
                                                            className="cp-form-textarea"
                                                            placeholder="Write your assignment response here..."
                                                            value={subText}
                                                            onChange={(e) => setSubText(e.target.value)}
                                                        ></textarea>
                                                    </div>

                                                    <div className="cp-form-group">
                                                        <label className="cp-form-label">Method 2: Upload a file (PDF, DOCX, etc.)</label>
                                                        <div 
                                                            className={`cp-file-dropzone ${subFile ? 'has-file' : ''}`}
                                                            onClick={() => document.getElementById('assign-file').click()}
                                                        >
                                                            <Upload size={24} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
                                                            <div>{subFile ? subFile.name : 'Click to select or drag & drop file'}</div>
                                                            <input 
                                                                id="assign-file"
                                                                type="file" 
                                                                hidden 
                                                                onChange={(e) => setSubFile(e.target.files[0])}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="cp-form-actions">
                                                        <button className="cp-btn-cancel" onClick={() => setShowSubForm(false)} disabled={submitting}>
                                                            Cancel
                                                        </button>
                                                        <button className="cp-btn-submit" style={{ marginTop: 0 }} onClick={handleAssignmentSubmit} disabled={submitting}>
                                                            {submitting ? (uploading ? 'Uploading File...' : 'Submitting...') : 'Submit Assignment'}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* VIDEO VIEW */
                        <div className="cp-video-scroll">
                            <div className="cp-video-box">
                                {activeLesson?.video_url ? (() => {
                                    const v = parseVideoUrl(activeLesson.video_url);
                                    if (v.type === 'youtube' || v.type === 'vimeo') {
                                        return <iframe src={v.src} style={{ position:'absolute', inset:0, width:'100%', height:'100%', border:'none' }} allowFullScreen title={activeLesson.title} allow="autoplay; encrypted-media" />;
                                    }
                                    return (
                                        <video 
                                            key={activeLesson.id} 
                                            src={v.src} 
                                            controls 
                                            autoPlay 
                                            preload="auto"
                                            playsInline
                                            onEnded={() => toggleLessonComplete(activeLesson.id)} 
                                            style={{ width:'100%', height:'100%', objectFit:'contain', background: '#000' }} 
                                        />
                                    );
                                })() : (
                                    <div className="cp-no-video">
                                        <div className="cp-play-circle"><Play size={36} fill="currentColor" /></div>
                                        <p style={{ color:'white', fontWeight:700, marginTop:'1rem' }}>Conceptual Session</p>
                                        <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'0.85rem', marginTop:'0.4rem' }}>Interactive content active</p>
                                    </div>
                                )}
                            </div>

                            <div className="cp-info">
                                <div className="cp-info-row">
                                    <div>
                                        <h2 className="cp-lesson-h2">{activeLesson?.title || 'Session Brief'}</h2>
                                        <div style={{ display:'flex', alignItems:'center', gap:'0.5rem', marginTop:'0.4rem' }}>
                                            <Star size={12} fill="currentColor" style={{ color:'#22D3EE' }} />
                                            <span style={{ color:'#22D3EE', fontSize:'0.7rem', fontWeight:900, textTransform:'uppercase', letterSpacing:'0.1em' }}>Core Module</span>
                                            <span style={{ width:1, height:10, background:'rgba(255,255,255,0.1)' }} />
                                            <span style={{ color:'rgba(255,255,255,0.4)', fontSize:'0.75rem' }}>Interactive Session</span>
                                        </div>
                                    </div>
                                    {/* Certificate button removed from here as per user request to move it to Dashboard/Course page */}
                                </div>
                                <div className="cp-action-row">
                                    <button
                                        className={`cp-mark-btn ${activeLesson?.completed ? 'done' : ''}`}
                                        onClick={() => activeLesson && !activeLesson.isQuiz && toggleLessonComplete(activeLesson.id)}
                                    >
                                        {activeLesson?.completed
                                            ? <><CheckCircle size={16} /> Content Mastered</>
                                            : <><Circle size={16} /> Mark as Read & Continue</>
                                        }
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </main>

                {/* ── SIDEBAR ── */}
                <aside className={`cp-sidebar ${sidebarOpen ? '' : 'hidden'}`}>
                    <div className="cp-sb-head">
                        <span className="cp-sb-title">Curriculum</span>
                        <span className="cp-sb-count">{curriculum.length}</span>
                    </div>
                    <div className="cp-sb-body">
                        {curriculum.map((section, sIdx) => {
                            const items = [
                                ...(section.lessons || []).map(l => ({ ...l, isQuiz: false, isAssignment: false })),
                                ...(section.quizzes || []).map(q => ({ ...q, isQuiz: true, isAssignment: false })),
                                ...(section.assignments || []).map(a => ({ ...a, isQuiz: false, isAssignment: true }))
                            ].sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
                            const flat = getFlattenedCurriculum(curriculum);
                            return (
                                <div key={section.id || sIdx} className="cp-sb-section">
                                    <div className="cp-sb-section-label">
                                        <span className="cp-sb-phase">Phase {sIdx + 1}</span>
                                        <span className="cp-sb-section-name">{section.title}</span>
                                    </div>
                                    {items.map((item) => {
                                        const isActive = activeLesson?.id === item.id && activeLesson?.isQuiz === item.isQuiz && activeLesson?.isAssignment === item.isAssignment;
                                        const isCompleted = item.completed;
                                        const itemIndex = flat.findIndex(f => f.id === item.id && f.isQuiz === item.isQuiz && f.isAssignment === item.isAssignment);
                                        const isLocked = itemIndex > 0 && !flat[itemIndex - 1]?.completed;
                                        return (
                                            <div
                                                key={`${item.isQuiz ? 'q' : 'l'}-${item.id}`}
                                                className={`cp-sb-item ${isActive ? 'active' : ''} ${isCompleted ? 'done' : ''} ${isLocked ? 'locked' : ''}`}
                                                onClick={() => !isLocked && setActiveLesson(item)}
                                            >
                                                <div className="cp-sb-icon">
                                                    {isLocked ? <Lock size={13} /> : isCompleted ? <CheckCircle size={13} /> : item.isQuiz ? <FileText size={13} /> : item.isAssignment ? <ClipboardList size={13} /> : <Play size={13} />}
                                                </div>
                                                <div className="cp-sb-text">
                                                    <div className="cp-sb-name">{item.title}</div>
                                                    <div className="cp-sb-type">{isLocked ? 'Locked' : item.isQuiz ? 'Assessment' : item.isAssignment ? 'Assignment' : 'Lesson'}</div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </div>

                </aside>
            </div>

            {/* Completion & Lesson Modals */}
            {renderCompletionModal()}
            {renderLessonModal()}
        </div>
    );
}
