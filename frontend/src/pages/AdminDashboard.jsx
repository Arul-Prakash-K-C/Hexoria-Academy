import React, { useState, useEffect, useContext } from 'react';
import { Users, BookOpen, AlertCircle, Database, Check, X, Clock, TrendingUp, ShieldCheck, Activity, Settings } from 'lucide-react';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import './Dashboard.css';

export default function AdminDashboard() {
    const { user } = useContext(AuthContext);
    const [pendingCourses, setPendingCourses] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const toast = useToast();
    const confirm = useConfirm();

    useEffect(() => {
        if (user?.token) {
            fetchData();
        }
    }, [user]);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const [statsRes, pendingRes] = await Promise.all([
                api.get('/admin/stats'),
                api.get('/admin/courses/pending')
            ]);

            setPendingCourses(pendingRes.data);
            setStats(statsRes.data);
        } catch (err) {
            console.error('Error fetching admin data:', err);
            setError('Failed to load admin data.');
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (courseId, courseTitle) => {
        try {
            await api.put(`/admin/courses/${courseId}/approve`);
            toast.success(`Program "${courseTitle}" is now live and published!`);
            fetchData();
        } catch (err) {
            console.error('Error approving course:', err);
            toast.error('Failed to approve program');
        }
    };

    const handleReject = async (courseId, courseTitle) => {
        const confirmed = await confirm({
            title: 'Revise Program',
            message: `Return "${courseTitle}" to the mentor? They will need to adjust the curriculum for quality standards.`,
            confirmText: 'Return for Revision',
            type: 'warning'
        });
        if (!confirmed) return;
        try {
            await api.put(`/admin/courses/${courseId}/reject`);
            toast.warning(`Program "${courseTitle}" returned to mentor.`);
            fetchData();
        } catch (err) {
            console.error('Error rejecting course:', err);
            toast.error('Failed to return program');
        }
    };

    return (
        <div className="dashboard-page container py-10 animate-fade-up">
            <header className="dashboard-header flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
                <div>
                    <div className="flex items-center gap-2 text-primary font-bold mb-2">
                        <ShieldCheck size={20} />
                        <span>Executive Oversight</span>
                    </div>
                    <h1 className="dashboard-title text-4xl font-extrabold mb-2">Platform <span className="text-primary">Ecosystem</span></h1>
                    <p className="text-muted font-medium">Monitoring program quality, learner growth, and system integrity.</p>
                </div>
                <div className="flex gap-3">
                    <button className="p-4 bg-slate-100 text-muted rounded-2xl hover:bg-primary/10 hover:text-primary transition-all">
                        <Settings size={22} />
                    </button>
                    <button className="p-4 bg-slate-100 text-muted rounded-2xl hover:bg-primary/10 hover:text-primary transition-all">
                        <Database size={22} />
                    </button>
                </div>
            </header>

            {/* Premium Stats Grid */}
            <div className="stats-grid mb-12">
                <div className="stat-card glass-panel p-8 rounded-[2.5rem] bg-primary text-white border-none shadow-xl">
                    <div className="w-14 h-14 rounded-2xl bg-white/20 text-white flex items-center justify-center mb-6">
                        <Users size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1">
                            {loading ? '...' : stats?.totalUsers || 0}
                        </span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-white/70">Global Learners</span>
                    </div>
                </div>
                <div className="stat-card glass-panel p-8 rounded-[2.5rem] bg-dark text-white border-none shadow-xl">
                    <div className="w-14 h-14 rounded-2xl bg-white/10 text-white flex items-center justify-center mb-6">
                        <BookOpen size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1">
                            {loading ? '...' : stats?.publishedCourses || 0}
                        </span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-white/60">Live Programs</span>
                    </div>
                </div>
                <div className="stat-card glass-panel p-8 rounded-[2.5rem] border-none shadow-sm hover:shadow-md transition-all bg-white">
                    <div className="w-14 h-14 rounded-2xl bg-accent/10 text-accent flex items-center justify-center mb-6">
                        <TrendingUp size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1 text-dark">
                            {loading ? '...' : stats?.totalEnrollments || 0}
                        </span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-muted">Total Enrollments</span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                {/* Program Approvals Queue */}
                <section className="glass-panel p-8 rounded-[2.5rem] border-none shadow-sm">
                    <div className="flex justify-between items-center mb-8">
                        <div className="flex items-center gap-3">
                            <div className="w-2 h-8 bg-accent rounded-full"></div>
                            <h2 className="text-2xl font-bold">Quality Control Queue</h2>
                        </div>
                        {!loading && pendingCourses.length > 0 && (
                            <span className="badge-pill bg-accent/10 text-accent border-none text-[10px]">{pendingCourses.length} Waiting</span>
                        )}
                    </div>

                    <div className="flex flex-col gap-4">
                        {loading ? (
                            <div className="p-10 text-center">
                                <div className="animate-spin h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                                <p className="text-muted font-bold text-sm">Syncing queue...</p>
                            </div>
                        ) : error ? (
                            <div className="p-6 bg-red-50 text-red-500 rounded-3xl text-sm font-bold">
                                {error}
                            </div>
                        ) : pendingCourses.length === 0 ? (
                            <div className="p-10 text-center bg-slate-50 rounded-[2rem]">
                                <Clock size={40} className="mx-auto mb-4 opacity-10" />
                                <p className="text-muted font-bold">All programs have been reviewed.</p>
                            </div>
                        ) : (
                            pendingCourses.map(course => (
                                <div key={course.id} className="p-6 bg-white rounded-3xl shadow-sm border border-slate-100 hover:border-primary/20 transition-all group">
                                    <div className="flex items-start justify-between">
                                        <div className="flex gap-4">
                                            <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-muted group-hover:bg-primary/10 group-hover:text-primary transition-all">
                                                <BookOpen size={20} />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-dark mb-1">{course.title}</h4>
                                                <div className="text-xs text-muted font-bold uppercase tracking-tighter mb-2">
                                                    Mentor: {course.instructor || 'Independent'} &bull; {course.category || 'Soft Skill'}
                                                </div>
                                                <div className="text-[10px] text-muted flex items-center gap-1 font-bold">
                                                    <Clock size={10} /> Submitted: {new Date(course.created_at).toLocaleDateString()}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                className="p-3 bg-red-50 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all shadow-sm"
                                                onClick={() => handleReject(course.id, course.title)}
                                                title="Return for Revision"
                                            >
                                                <X size={18} />
                                            </button>
                                            <button
                                                className="p-3 bg-primary text-white rounded-xl hover:scale-105 transition-all shadow-lg shadow-primary/20"
                                                onClick={() => handleApprove(course.id, course.title)}
                                                title="Approve & Publish"
                                            >
                                                <Check size={18} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </section>

                {/* Ecosystem Pulse */}
                <section className="glass-panel p-8 rounded-[2.5rem] border-none shadow-sm">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="w-2 h-8 bg-primary rounded-full"></div>
                        <h2 className="text-2xl font-bold">Ecosystem Pulse</h2>
                    </div>
                    
                    <div className="flex flex-col gap-4">
                        {[
                            { label: 'Growth Programs', value: stats?.publishedCourses || 0, icon: BookOpen, color: 'text-primary' },
                            { label: 'Evaluation Queue', value: stats?.pendingCourses || 0, icon: Clock, color: 'text-accent' },
                            { label: 'Global Community', value: stats?.totalUsers || 0, icon: Users, color: 'text-secondary' },
                            { label: 'Knowledge Transfer', value: stats?.totalEnrollments || 0, icon: Activity, color: 'text-primary' }
                        ].map((item, idx) => (
                            <div key={idx} className="flex justify-between items-center p-6 bg-white rounded-3xl shadow-sm border border-slate-50">
                                <div className="flex items-center gap-4">
                                    <div className={`p-3 rounded-xl bg-slate-50 ${item.color}`}>
                                        <item.icon size={20} />
                                    </div>
                                    <span className="text-sm font-bold text-dark">{item.label}</span>
                                </div>
                                <span className="text-lg font-black text-dark">{loading ? '...' : item.value}</span>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </div>
    );
}
