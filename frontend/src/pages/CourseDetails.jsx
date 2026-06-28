import React, { useState, useEffect, useContext } from 'react';
import { Play, Check, Heart, Share2, Star, Clock, Globe, Award, AlertCircle, Sparkles, BookOpen } from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './CourseDetails.css';

export default function CourseDetails() {
    const { id } = useParams();
    const [activeTab, setActiveTab] = useState('curriculum');
    const [isWishlisted, setIsWishlisted] = useState(false);
    const [course, setCourse] = useState(null);
    const [enrollment, setEnrollment] = useState(null);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const { user } = useContext(AuthContext);
    const toast = useToast();

    useEffect(() => {
        const fetchCourse = async () => {
            try {
                const res = await api.get(`/courses/${id}`);
                setCourse(res.data);
            } catch (err) {
                console.error("Error fetching course", err);
            } finally {
                setLoading(false);
            }
        };

        const fetchWishlistStatus = async () => {
            if (!user?.token) return;
            try {
                const res = await api.get('/user/wishlist');
                const found = res.data.find(item => item.id === parseInt(id));
                if (found) setIsWishlisted(true);
            } catch (err) {
                console.error("Error fetching wishlist status", err);
            }
        };

        const fetchEnrollmentStatus = async () => {
            if (!user?.token) return;
            try {
                const res = await api.get(`/learn/${id}`);
                setEnrollment(res.data.enrollment);
            } catch (err) {
                // Not enrolled, that's fine
                setEnrollment(null);
            }
        };

        fetchCourse();
        fetchWishlistStatus();
        fetchEnrollmentStatus();
    }, [id, user]);

    const toggleWishlist = async () => {
        if (!user) {
            navigate('/login');
            return;
        }

        try {
            if (isWishlisted) {
                await api.delete(`/user/wishlist/${id}`);
                setIsWishlisted(false);
                toast.info("Removed from your library");
            } else {
                await api.post(`/user/wishlist/${id}`);
                setIsWishlisted(true);
                toast.success("Saved to your personal collection");
            }
        } catch (err) {
            console.error("Error toggling wishlist", err);
            toast.error("Failed to update wishlist");
        }
    };

    const handleEnroll = async () => {
        if (!user) {
            navigate('/login');
            return;
        }

        try {
            await api.post(`/learn/${id}/enroll`);
            toast.success("Welcome to the program! Beginning your transformation...");
            navigate(`/learn/${id}`);
        } catch (err) {
            if (err.response?.status === 400 && err.response?.data?.message === 'Already enrolled in this course') {
                navigate(`/learn/${id}`);
            } else {
                toast.error(err.response?.data?.message || 'Error joining the program');
            }
        }
    };

    if (loading) {
        return (
            <div className="container p-20 flex flex-col items-center justify-center gap-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                <p className="text-muted font-medium">Preparing your transformation experience...</p>
            </div>
        );
    }
    
    if (!course) return <div className="p-20 text-center text-red-500 font-bold">This program is no longer available.</div>;

    const totalLectures = course.curriculum?.reduce((sum, sec) => sum + (sec.lessons?.length || 0), 0) || 0;

    return (
        <div className="course-details-page bg-light">
            {/* Premium Header Section */}
            <section className="course-hero premium-gradient text-white py-20 relative overflow-hidden">
                <div className="hexagon-bg opacity-10"></div>
                
                {course.status !== 'Published' && (
                    <div className="absolute top-0 left-0 w-full bg-accent text-white text-center py-2 font-bold z-20 flex justify-center items-center gap-2">
                        <AlertCircle size={18} /> Administrative Preview Mode
                    </div>
                )}
                
                <div className="container hero-grid grid-2-col gap-12 relative z-10">
                    <div className="course-hero-content animate-fade-up">
                        <div className="flex items-center gap-2 mb-6">
                            <span className="glass-panel px-4 py-1 rounded-full text-xs font-bold tracking-widest uppercase">
                                {course.category || 'Soft Skills'}
                            </span>
                        </div>
                        
                        <h1 className="course-title-hero text-5xl font-extrabold mb-6 leading-tight">
                            {course.title}
                        </h1>
                        
                        <p className="course-subtitle-hero text-xl text-white/80 mb-8 max-w-2xl leading-relaxed">
                            {course.description || "Master the concepts with practical, hands-on learning designed for the modern professional."}
                        </p>
                        
                        <div className="course-meta-hero flex items-center gap-6 mb-8 text-sm font-semibold">
                            <span className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-lg">
                                <Star size={18} fill="#00C2A8" stroke="none" /> 
                                <span className="text-accent">{course.rating || '4.9'} Rating</span>
                            </span>
                            <span className="text-white/70">{course.students_enrolled || 0} Learners Journeying</span>
                            <span className="flex items-center gap-2 text-white/70">
                                <Globe size={18} /> Delivered in English
                            </span>
                        </div>
                        
                        <div className="course-creator flex items-center gap-3">
                            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                                <Award className="text-accent" />
                            </div>
                            <div>
                                <div className="text-xs text-white/50 uppercase tracking-wider font-bold">Guided by</div>
                                <div className="text-lg font-bold">{course.instructor || 'Hexoria Expert Mentor'}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Main Content Area */}
            <div className="container details-layout grid grid-cols-1 lg:grid-cols-3 gap-12 py-12">
                <div className="main-column lg:col-span-2">
                    {/* Navigation Tabs */}
                    <div className="details-tabs flex gap-8 border-b mb-10 overflow-x-auto">
                        <button
                            className={`tab-btn pb-4 text-lg font-bold transition-all relative ${activeTab === 'curriculum' ? 'text-primary' : 'text-muted'}`}
                            onClick={() => setActiveTab('curriculum')}
                        >
                            Curriculum
                            {activeTab === 'curriculum' && <span className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-full"></span>}
                        </button>
                        <button
                            className={`tab-btn pb-4 text-lg font-bold transition-all relative ${activeTab === 'overview' ? 'text-primary' : 'text-muted'}`}
                            onClick={() => setActiveTab('overview')}
                        >
                            Program Overview
                            {activeTab === 'overview' && <span className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-full"></span>}
                        </button>
                    </div>

                    {/* Curriculum Content */}
                    {activeTab === 'curriculum' && (
                        <div className="tab-content animate-fade-up">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-2xl font-bold">Journey Roadmap</h2>
                                <div className="text-sm font-semibold text-muted">
                                    {course.curriculum?.length || 0} Milestones • {totalLectures} Interactive Lessons
                                </div>
                            </div>

                            <div className="curriculum-list flex flex-col gap-4">
                                {course.curriculum?.map((section, idx) => (
                                    <div key={section.id} className="card p-0 overflow-hidden border-none shadow-sm hover:shadow-md transition-shadow">
                                        <div className="section-header p-6 bg-slate-50 flex justify-between items-center border-b">
                                            <div className="flex gap-4">
                                                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                                                    {idx + 1}
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-lg">{section.title}</h3>
                                                    <span className="text-xs text-muted font-bold uppercase tracking-wider">Milestone Focus</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="section-body p-2">
                                            {(() => {
                                                const items = [
                                                    ...(section.lessons || []).map(l => ({ ...l, isQuiz: false })),
                                                    ...(section.quizzes || []).map(q => ({ ...q, isQuiz: true }))
                                                ].sort((a, b) => a.order_index - b.order_index);

                                                if (items.length === 0) return <div className="p-4 text-muted italic text-sm text-center">Journey map being refined...</div>;

                                                return items.map((item, iIdx) => (
                                                    <div className="lesson-item flex items-center justify-between p-4 hover:bg-slate-50 rounded-xl transition-colors cursor-default" key={`${item.isQuiz ? 'q' : 'l'}-${item.id}`}>
                                                        <div className="flex items-center gap-4">
                                                            {item.isQuiz ? <Sparkles size={18} className="text-accent" /> : <Play size={18} className="text-primary" />}
                                                            <span className="font-semibold text-dark">{item.title}</span>
                                                        </div>
                                                        <span className={`text-[10px] uppercase tracking-widest font-bold px-2 py-0.5 rounded-full ${item.isQuiz ? 'bg-accent/10 text-accent' : 'bg-primary/10 text-primary'}`}>
                                                            {item.isQuiz ? 'Assessment' : 'Interactive Lesson'}
                                                        </span>
                                                    </div>
                                                ));
                                            })()}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Overview Content */}
                    {activeTab === 'overview' && (
                        <div className="tab-content animate-fade-up glass-panel p-8 rounded-3xl">
                            <h2 className="text-2xl font-bold mb-6">About this Transformation</h2>
                            <p className="mb-10 whitespace-pre-line text-muted leading-relaxed text-lg">
                                {course.description || "No description provided."}
                            </p>

                            <h2 className="text-2xl font-bold mb-6">Prerequisites for Growth</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {course.requirements ? (
                                    course.requirements.split('\n').filter(r => r.trim()).map((req, i) => (
                                        <div key={i} className="flex items-start gap-3 p-4 bg-white rounded-2xl shadow-sm">
                                            <Check className="text-accent mt-1 shrink-0" size={18} />
                                            <span className="text-sm font-medium text-dark">{req}</span>
                                        </div>
                                    ))
                                ) : (
                                    <div className="flex items-start gap-3 p-4 bg-white rounded-2xl shadow-sm">
                                        <Check className="text-accent mt-1 shrink-0" size={18} />
                                        <span className="text-sm font-medium text-dark">An open mind and a desire for personal growth.</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Fixed Enrollment Sidebar */}
                <div className="sidebar-column">
                    <div className="enrollment-card card sticky top-24 overflow-hidden border-none shadow-xl rounded-[2.5rem]">
                        <div className="relative aspect-video bg-slate-100 overflow-hidden" style={course.image_url ? { backgroundImage: `url(${course.image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}>
                            {!course.image_url && (
                                <div className="absolute inset-0 flex items-center justify-center bg-primary/5">
                                    <BookOpen size={48} className="text-primary/20" />
                                </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                            <div className="absolute bottom-6 left-6 text-white font-bold text-lg flex items-center gap-2">
                                <Sparkles size={20} className="text-accent" /> Premium Experience
                            </div>
                        </div>

                        <div className="p-8">
                            <div className="flex items-end gap-2 mb-8">
                                <span className="text-4xl font-black text-dark">${Number(course.price).toFixed(2)}</span>
                                <span className="text-sm text-muted font-bold mb-1 uppercase tracking-tighter">Full Program Access</span>
                            </div>

                            {user?.role === 'instructor' && user?.id === course.instructor_id ? (
                                <button
                                    className="btn btn-secondary w-full py-4 rounded-2xl mb-4 font-bold border-2"
                                    onClick={() => navigate(`/build/${course.id}`)}
                                >
                                    Manage Curriculum
                                </button>
                            ) : enrollment ? (
                                <>
                                    <button
                                        className="btn btn-primary w-full py-4 rounded-2xl mb-4 font-bold shadow-primary/30"
                                        onClick={() => navigate(`/learn/${id}`)}
                                    >
                                        {enrollment.progress_percentage === 100 ? 'Review Program' : 'Continue Journey'}
                                    </button>
                                    {enrollment.progress_percentage === 100 && (
                                        <button
                                            className="btn btn-secondary w-full py-4 rounded-2xl mb-4 font-bold border-2 flex items-center justify-center gap-2"
                                            onClick={async () => {
                                                try {
                                                    const res = await api.post(`/learn/${id}/certificate`);
                                                    navigate(`/certificate/${res.data.certificate_code}`);
                                                } catch (err) {
                                                    toast.error("Error retrieving certificate");
                                                }
                                            }}
                                        >
                                            <Award size={18} /> View Certificate
                                        </button>
                                    )}
                                </>
                            ) : (
                                <button
                                    className="btn btn-primary w-full py-4 rounded-2xl mb-4 font-bold animate-pulse-glow shadow-primary/30"
                                    onClick={handleEnroll}
                                    disabled={course.status !== 'Published'}
                                >
                                    {course.status === 'Published' ? 'Start Your Journey' : 'Program Opening Soon'}
                                </button>
                            )}

                            <div className="flex gap-4 mb-8">
                                <button
                                    className={`flex-1 py-3 rounded-2xl flex items-center justify-center transition-all ${isWishlisted ? 'bg-primary/10 text-primary' : 'bg-slate-50 text-muted hover:bg-slate-100'}`}
                                    onClick={toggleWishlist}
                                >
                                    <Heart size={22} fill={isWishlisted ? 'currentColor' : 'none'} />
                                </button>
                                <button
                                    className="flex-1 py-3 bg-slate-50 text-muted hover:bg-slate-100 rounded-2xl flex items-center justify-center transition-all"
                                    onClick={() => { navigator.clipboard.writeText(window.location.href); toast.info('Program link copied'); }}
                                >
                                    <Share2 size={22} />
                                </button>
                            </div>

                            <div className="include-list border-t pt-6">
                                <h4 className="text-xs font-bold uppercase tracking-widest text-muted mb-4">Journey Highlights:</h4>
                                <ul className="flex flex-col gap-3">
                                    <li className="flex items-center gap-3 text-sm font-bold text-dark">
                                        <div className="w-5 h-5 rounded-full bg-accent/20 flex items-center justify-center text-accent"><Check size={12} strokeWidth={4} /></div>
                                        Lifetime Mastery Access
                                    </li>
                                    <li className="flex items-center gap-3 text-sm font-bold text-dark">
                                        <div className="w-5 h-5 rounded-full bg-accent/20 flex items-center justify-center text-accent"><Check size={12} strokeWidth={4} /></div>
                                        Verified Expert Certificate
                                    </li>
                                    <li className="flex items-center gap-3 text-sm font-bold text-dark">
                                        <div className="w-5 h-5 rounded-full bg-accent/20 flex items-center justify-center text-accent"><Check size={12} strokeWidth={4} /></div>
                                        Interactive Peer Learning
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
