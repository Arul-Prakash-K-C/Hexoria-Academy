import React, { useState, useEffect, useContext } from 'react';
import { DollarSign, BookOpen, Users, TrendingUp, Clock, CheckCircle, AlertCircle, Trash2, Plus, Sparkles, BarChart3, Presentation, Edit3, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import './Dashboard.css';

export default function InstructorDashboard() {
    const navigate = useNavigate();
    const { user } = useContext(AuthContext);
    const token = user?.token;
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const toast = useToast();
    const confirm = useConfirm();

    useEffect(() => {
        const fetchInstructorCourses = async () => {
            setLoading(true);
            try {
                const res = await api.get('/courses/instructor');
                setCourses(res.data);
            } catch (error) {
                console.error('Error fetching instructor courses:', error);
            } finally {
                setLoading(false);
            }
        };

        if (token && user) fetchInstructorCourses();
    }, [token, user]);

    const activeCoursesCount = courses.filter(c => c.status?.toLowerCase() === 'published').length;
    const pendingCount = courses.filter(c => c.status?.toLowerCase() === 'pending').length;
    const draftCount = courses.filter(c => c.status?.toLowerCase() === 'draft').length;
    const totalStudents = courses.reduce((sum, c) => sum + (c.students_enrolled || 0), 0);

    const handleDelete = async (courseId, courseTitle) => {
        const confirmed = await confirm({
            title: 'Archive Program',
            message: `Are you sure you want to archive "${courseTitle}"? This will permanently remove all associated curriculum and insights.`,
            confirmText: 'Archive Forever',
            type: 'danger'
        });
        if (!confirmed) return;
        try {
            await api.delete(`/courses/${courseId}`);
            setCourses(prev => prev.filter(c => c.id !== courseId));
            toast.success(`"${courseTitle}" has been archived.`);
        } catch (err) {
            toast.error('Failed to archive program.');
        }
    };

    const getStatusBadge = (status) => {
        const s = status?.toLowerCase();
        switch (s) {
            case 'published':
                return <span className="badge-pill bg-primary/10 text-primary border-none text-[10px]"><CheckCircle size={12} /> Active</span>;
            case 'pending':
                return <span className="badge-pill bg-accent/10 text-accent border-none text-[10px]"><Clock size={12} /> Under Review</span>;
            case 'draft':
            default:
                return <span className="badge-pill bg-slate-100 text-muted border-none text-[10px]"><AlertCircle size={12} /> Preparation</span>;
        }
    };

    return (
        <div className="dashboard-page container py-10 animate-fade-up">
            <header className="dashboard-header flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
                <div>
                    <div className="flex items-center gap-2 text-primary font-bold mb-2">
                        <Presentation size={20} />
                        <span>Instructor Control Center</span>
                    </div>
                    <h1 className="dashboard-title text-4xl font-extrabold mb-2">Welcome, <span className="text-primary">{user?.full_name?.split(' ')[0] || 'Mentor'}</span>!</h1>
                    <p className="text-muted font-medium">Manage your transformation programs and analyze learner impact.</p>
                </div>
                <button
                    className="btn btn-primary px-8 py-4 rounded-2xl shadow-lg flex items-center gap-2 font-bold"
                    onClick={() => navigate('/build')}
                >
                    <Plus size={20} /> Design New Program
                </button>
            </header>

            <div className="stats-grid mb-12">
                <div className="stat-card glass-panel p-8 rounded-[2.5rem] border-none shadow-sm hover:shadow-md transition-all">
                    <div className="w-14 h-14 rounded-2xl bg-accent/10 text-accent flex items-center justify-center mb-6">
                        <DollarSign size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1">$0.00</span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-muted">Impact Revenue</span>
                    </div>
                </div>
                <div className="stat-card glass-panel p-8 rounded-[2.5rem] border-none shadow-sm hover:shadow-md transition-all">
                    <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-6">
                        <BookOpen size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1">{activeCoursesCount}</span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-muted">Active Programs</span>
                    </div>
                </div>
                <div className="stat-card glass-panel p-8 rounded-[2.5rem] border-none shadow-sm hover:shadow-md transition-all cursor-pointer" onClick={() => navigate('/instructor/students')}>
                    <div className="w-14 h-14 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center mb-6">
                        <Users size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1">{totalStudents}</span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-muted">Active Learners</span>
                    </div>
                </div>
                <div className="stat-card glass-panel p-8 rounded-[2.5rem] border-none shadow-sm hover:shadow-md transition-all">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-muted flex items-center justify-center mb-6">
                        <BarChart3 size={28} />
                    </div>
                    <div className="stat-info">
                        <span className="stat-value text-4xl font-black block mb-1">4.9</span>
                        <span className="stat-label text-sm font-bold uppercase tracking-wider text-muted">Avg. Transformation</span>
                    </div>
                </div>
            </div>

            <section className="mt-8">
                <div className="flex items-center gap-3 mb-8">
                    <div className="w-2 h-8 bg-primary rounded-full"></div>
                    <h2 className="text-2xl font-bold">Your Transformation Portfolio</h2>
                </div>

                <div className="glass-panel p-2 rounded-[2.5rem] overflow-hidden border-none shadow-sm">
                    <table className="data-table w-full">
                        <thead>
                            <tr className="text-left text-xs font-black uppercase tracking-widest text-muted/60">
                                <th className="p-6">Program Identity</th>
                                <th className="p-6">Learners</th>
                                <th className="p-6">Impact Score</th>
                                <th className="p-6">Status</th>
                                <th className="p-6 text-right">Management</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="5" className="p-20 text-center text-muted font-bold">
                                        <div className="animate-spin h-10 w-10 border-b-2 border-primary mx-auto mb-4"></div>
                                        Syncing portfolio...
                                    </td>
                                </tr>
                            ) : courses.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="p-20 text-center">
                                        <Sparkles size={60} className="mb-4 mx-auto opacity-10" />
                                        <h3 className="text-xl font-bold mb-2">No programs designed yet</h3>
                                        <p className="text-muted mb-8 max-w-md mx-auto">Start sharing your expertise in leadership, communication, or emotional intelligence.</p>
                                        <button
                                            className="btn btn-primary px-8 py-3 rounded-2xl font-bold"
                                            onClick={() => navigate('/build')}
                                        >
                                            Begin First Program
                                        </button>
                                    </td>
                                </tr>
                            ) : (
                                courses.map(course => (
                                    <tr key={course.id} className="hover:bg-slate-50 transition-colors border-t border-slate-100 first:border-none">
                                        <td className="p-6">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
                                                    {course.category?.substring(0, 2).toUpperCase() || 'SS'}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-dark">{course.title}</div>
                                                    <div className="text-[10px] font-black uppercase tracking-tighter text-muted">{course.category || 'Soft Skill'}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-6 font-bold">{course.students_enrolled || 0} Learners</td>
                                        <td className="p-6">
                                            <div className="flex items-center gap-1 font-bold">
                                                <Sparkles size={14} className="text-accent" />
                                                {course.rating > 0 ? course.rating : 'New'}
                                            </div>
                                        </td>
                                        <td className="p-6">
                                            {getStatusBadge(course.status)}
                                        </td>
                                        <td className="p-6">
                                            <div className="flex items-center justify-end gap-3">
                                                <button
                                                    className="p-3 bg-slate-100 text-muted hover:bg-primary/10 hover:text-primary rounded-xl transition-all"
                                                    onClick={() => navigate(course.status?.toLowerCase() === 'draft' ? `/build/${course.id}` : `/course/${course.id}`)}
                                                    title={course.status?.toLowerCase() === 'draft' ? 'Edit Curriculum' : 'View Program'}
                                                >
                                                    {course.status?.toLowerCase() === 'draft' ? <Edit3 size={18} /> : <Eye size={18} />}
                                                </button>
                                                <button
                                                    className="p-3 bg-slate-100 text-muted hover:bg-primary/10 hover:text-primary rounded-xl transition-all"
                                                    onClick={() => navigate('/instructor/students')}
                                                    title="Manage Students"
                                                >
                                                    <Users size={18} />
                                                </button>
                                                <button
                                                    className="p-3 bg-slate-100 text-muted hover:bg-accent/10 hover:text-accent rounded-xl transition-all"
                                                    onClick={() => navigate(`/quiz-manager/${course.id}`)}
                                                    title="Manage Assessments"
                                                >
                                                    <CheckCircle size={18} />
                                                </button>
                                                <button
                                                    className="p-3 bg-slate-100 text-muted hover:bg-red-50 hover:text-red-500 rounded-xl transition-all"
                                                    onClick={() => handleDelete(course.id, course.title)}
                                                    title="Archive Program"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}
