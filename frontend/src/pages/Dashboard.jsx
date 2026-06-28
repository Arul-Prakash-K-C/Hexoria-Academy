import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import './Dashboard.css';
import { BookOpen, Award, Clock, PlayCircle, ArrowRight, Sparkles, TrendingUp, Target } from 'lucide-react';

export default function Dashboard() {
    const navigate = useNavigate();
    const { user } = useContext(AuthContext);
    const [courses, setCourses] = useState([]);
    const [certificates, setCertificates] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            if (!user?.token) { setLoading(false); return; }
            try {
                const [coursesRes, certsRes] = await Promise.all([
                    api.get('/learn/my-courses'),
                    api.get('/learn/my-certificates')
                ]);
                setCourses(coursesRes.data);
                setCertificates(certsRes.data);
            } catch (err) {
                console.error('Error fetching dashboard data:', err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [user]);

    const inProgressCourses = courses.filter(c => c.progress_percentage > 0 && c.progress_percentage < 100);
    const completedCount = courses.filter(c => c.progress_percentage === 100).length;

    return (
        <div className="dashboard-page container py-10 animate-fade-up">
            <header className="dashboard-header mb-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <div className="flex items-center gap-2 text-primary font-bold mb-2">
                        <TrendingUp size={20} />
                        <span>Growth Trajectory</span>
                    </div>
                    <h1 className="dashboard-title text-4xl font-extrabold mb-2">Welcome back, <span className="text-primary">{user?.full_name?.split(' ')[0] || 'Learner'}</span>!</h1>
                    <p className="text-muted font-medium">Your personal soft-skills mastery dashboard is ready.</p>
                </div>
                <div className="flex gap-3">
                    <button className="btn btn-primary px-6 py-3 rounded-2xl shadow-lg flex items-center gap-2" onClick={() => navigate('/courses')}>
                        <Sparkles size={18} /> Explore New Skills
                    </button>
                </div>
            </header>

            <div className="stats-grid mb-12">
                <div className="stat-card glass-panel p-8 rounded-[2rem] border-none shadow-sm hover:shadow-md transition-all">
                    <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-6">
                        <BookOpen size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1">{loading ? '...' : courses.length}</span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-muted">Programs Joined</span>
                    </div>
                </div>
                <div className="stat-card glass-panel p-8 rounded-[2rem] border-none shadow-sm hover:shadow-md transition-all">
                    <div className="w-14 h-14 rounded-2xl bg-accent/10 text-accent flex items-center justify-center mb-6">
                        <Award size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1">{loading ? '...' : certificates.length}</span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-muted">Certifications</span>
                    </div>
                </div>
                <div className="stat-card glass-panel p-8 rounded-[2rem] border-none shadow-sm hover:shadow-md transition-all">
                    <div className="w-14 h-14 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center mb-6">
                        <Target size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1">{loading ? '...' : completedCount}</span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-muted">Skills Mastered</span>
                    </div>
                </div>
            </div>

            <section className="learning-section mb-16">
                <div className="flex justify-between items-center mb-8">
                    <div className="flex items-center gap-3">
                        <div className="w-2 h-8 bg-primary rounded-full"></div>
                        <h2 className="text-2xl font-bold">Continue your transformation</h2>
                    </div>
                    {courses.length > 0 && (
                        <button className="btn all-programs-btn" onClick={() => navigate('/my-courses')}>
                            View All Programs <ArrowRight size={16} />
                        </button>
                    )}
                </div>

                {loading ? (
                    <div className="p-20 text-center glass-panel rounded-[2rem]">
                        <div className="animate-spin h-10 w-10 border-b-2 border-primary mx-auto mb-4"></div>
                        <p className="text-muted font-bold">Syncing your journey...</p>
                    </div>
                ) : inProgressCourses.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {inProgressCourses.slice(0, 3).map(course => (
                            <div key={course.id} className="card p-0 overflow-hidden rounded-[2.5rem] border-none shadow-sm hover:shadow-xl transition-all group">
                                <div className="aspect-video relative overflow-hidden" style={course.image_url ? { backgroundImage: `url(${course.image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { backgroundColor: '#F1F5F9' }}>
                                    {!course.image_url && <PlayCircle size={48} className="text-primary/20 absolute inset-0 m-auto" />}
                                    <div className="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-all"></div>
                                </div>
                                <div className="p-8">
                                    <div className="flex justify-between items-start mb-4">
                                        <h3 className="font-bold text-lg leading-tight line-clamp-2">{course.title}</h3>
                                        <span className="text-[10px] font-black bg-primary/10 text-primary px-2 py-0.5 rounded-full uppercase tracking-widest">Active</span>
                                    </div>
                                    <p className="text-sm text-muted mb-6">Expert: <span className="text-dark font-bold">{course.instructor || 'Hexoria Mentor'}</span></p>
                                    
                                    <div className="mt-auto">
                                        <div className="flex justify-between items-center text-xs font-bold mb-2">
                                            <span>{course.progress_percentage}% Mastery</span>
                                            <span className="text-muted">Ongoing</span>
                                        </div>
                                        <div className="progress-bar-container bg-slate-100 w-full h-2 rounded-full mb-8 overflow-hidden">
                                            <div
                                                className="progress-fill-player bg-primary h-full rounded-full"
                                                style={{ width: `${course.progress_percentage}%` }}
                                            ></div>
                                        </div>
                                        <button
                                            className="btn btn-primary w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-2 group-hover:scale-[1.02] transition-transform"
                                            onClick={() => navigate(`/learn/${course.id}`)}
                                        >
                                            Continue Session <PlayCircle size={18} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : courses.length > 0 ? (
                    <div className="p-20 text-center glass-panel rounded-[2rem]">
                        <BookOpen size={60} className="mb-4 mx-auto opacity-10" />
                        <h3 className="text-xl font-bold mb-2">Ready to start?</h3>
                        <p className="text-muted mb-8 max-w-md mx-auto">You have enrolled programs waiting for your attention. Begin your journey today.</p>
                        <button className="btn btn-primary px-8 py-3 rounded-2xl font-bold" onClick={() => navigate('/my-courses')}>Open My Library</button>
                    </div>
                ) : (
                    <div className="p-20 text-center glass-panel rounded-[2rem]">
                        <Target size={60} className="mb-4 mx-auto opacity-10" />
                        <h3 className="text-xl font-bold mb-2">Define Your Future</h3>
                        <p className="text-muted mb-8 max-w-md mx-auto">Master the soft skills that drive high-performance careers. Start with your first program.</p>
                        <button className="btn btn-primary px-8 py-3 rounded-2xl font-bold" onClick={() => navigate('/courses')}>Browse Programs</button>
                    </div>
                )}
            </section>

            {/* Mastery Achievements Section */}
            {certificates.length > 0 && (
                <section className="achievements-section mb-12">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="w-2 h-8 bg-accent rounded-full"></div>
                        <h2 className="text-2xl font-bold">Mastery Achievements</h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {certificates.map(cert => (
                            <div key={cert.certificate_code} className="cert-card glass-panel p-6 rounded-3xl flex items-center gap-6 border border-white/10 hover:border-accent/30 transition-all group">
                                <div className="w-16 h-16 rounded-2xl bg-accent/10 text-accent flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                                    <Award size={32} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-bold text-lg truncate mb-1">{cert.course_title}</h3>
                                    <p className="text-xs text-muted font-medium mb-3">Verified by {cert.instructor}</p>
                                    <button 
                                        className="btn cert-btn"
                                        onClick={() => navigate(`/certificate/${cert.certificate_code}`)}
                                    >
                                        View Certificate <ArrowRight size={14} />
                                    </button>
                                </div>
                                <div className="text-right hidden sm:block">
                                    <div className="text-[10px] font-black uppercase tracking-widest text-muted mb-1">Issued</div>
                                    <div className="text-xs font-bold">{new Date(cert.issued_at).toLocaleDateString()}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
