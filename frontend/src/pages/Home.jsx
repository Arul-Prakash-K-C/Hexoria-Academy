import React, { useState, useEffect } from 'react';
import { Play, TrendingUp, Users, Award, Star, BookOpen, MessageCircle, Heart, Zap } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import api from '../api';
import './Home.css';
import HeroScene from '../components/HeroScene';export default function Home() {
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchCourses = async () => {
            try {
                const res = await api.get('/courses');
                // Filter or sort by rating if possible, otherwise just take first 4
                setCourses(res.data.slice(0, 4));
            } catch (err) {
                console.error("Error fetching courses", err);
            } finally {
                setLoading(false);
            }
        };
        fetchCourses();
    }, []);

    // Framer Motion variants
    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.2,
                delayChildren: 0.3
            }
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        visible: {
            opacity: 1,
            y: 0,
            transition: { duration: 0.8, ease: [0.25, 1, 0.5, 1] }
        }
    };

    return (
        <div className="home-page">
            {/* Cinematic Hero Section */}
            <section className="hero-section">
                <div className="hero-glow-1"></div>
                <div className="hero-glow-2"></div>
                
                {/* 3D Scene Container */}
                <div className="scene-wrapper">
                    <HeroScene />
                </div>

                <div className="container relative z-10 my-auto">
                    <div className="cinematic-grid">
                        {/* LEFT: Content Card */}
                        <motion.div 
                            className="hero-content cinematic-content"
                            variants={containerVariants}
                            initial="hidden"
                            animate="visible"
                        >
                            <motion.div variants={itemVariants} className="badge-pill mb-4 glow-badge">
                                <Zap size={16} /> #1 Soft Skills Training Platform
                            </motion.div>
                            
                            <motion.h1 variants={itemVariants} className="hero-title cinematic-title">
                                Master the Art of <br/>
                                <span className="text-gradient">Human Connection</span>
                            </motion.h1>
                            
                            <motion.p variants={itemVariants} className="hero-subtitle cinematic-subtitle">
                                Hexoria Academy is the premium platform for professionals to master leadership, communication, and emotional intelligence in a next-generation digital universe.
                            </motion.p>
                            
                            <motion.div variants={itemVariants} className="hero-actions cinematic-actions">
                                <Link to="/courses" className="btn btn-primary pulse-btn cinematic-btn">Start Your Transformation</Link>
                                <Link to="/courses" className="btn btn-secondary glass-btn flex items-center gap-2 cinematic-glass-btn">
                                    <Play size={20} fill="currentColor" /> View Programs
                                </Link>
                            </motion.div>
                            
                            <motion.div variants={itemVariants} className="hero-stats cinematic-stats">
                                <div className="stat-item">
                                    <span className="stat-number">25K+</span>
                                    <span className="stat-text">Global Leaders</span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-number">120+</span>
                                    <span className="stat-text">Workshops</span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-number">4.9/5</span>
                                    <span className="stat-text">Success Rate</span>
                                </div>
                            </motion.div>
                        </motion.div>

                        {/* RIGHT: Empty div to occupy grid space, 3D scene sits absolutely behind/over it */}
                        <div className="hero-visual-placeholder hide-mobile"></div>
                    </div>
                </div>
            </section>

            {/* Premium Features Section */}
            <section className="features-section bg-light py-12">
                <div className="container">
                    <div className="text-center mb-10">
                        <h2 className="section-title">Why Soft Skills Matter?</h2>
                        <p className="text-muted max-w-2xl mx-auto">Technical skills get you the interview, but soft skills get you the job and the promotion. Experience a learning ecosystem built for tangible career results.</p>
                    </div>

                    <div className="feature-grid">
                        <div className="feature-card card hover-3d-tilt">
                            <div className="feature-icon-wrapper bg-primary-light text-primary"><Users size={28} /></div>
                            <h3 className="font-bold text-lg mt-4 mb-2">Psychology-Backed</h3>
                            <p className="text-muted text-sm">Learn frameworks rooted in behavioral psychology and modern leadership theory.</p>
                        </div>
                        <div className="feature-card card hover-3d-tilt">
                            <div className="feature-icon-wrapper bg-accent-light text-accent"><Award size={28} /></div>
                            <h3 className="font-bold text-lg mt-4 mb-2">Global Certification</h3>
                            <p className="text-muted text-sm">Earn industry-recognized certificates that validate your interpersonal expertise.</p>
                        </div>
                        <div className="feature-card card hover-3d-tilt">
                            <div className="feature-icon-wrapper bg-secondary-light text-secondary"><BookOpen size={28} /></div>
                            <h3 className="font-bold text-lg mt-4 mb-2">Immersive Learning</h3>
                            <p className="text-muted text-sm">Interactive scenarios and role-playing exercises for real-world application.</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Featured Courses */}
            <section className="featured-section container py-12">
                <div className="flex justify-between items-end mb-8">
                    <div>
                        <h2 className="section-title mb-1">Top Transformation Programs</h2>
                        <p className="text-muted">Master the skills that top 1% of performers use daily.</p>
                    </div>
                    <Link to="/courses" className="btn btn-secondary btn-sm text-primary font-bold">Explore All &rarr;</Link>
                </div>

                <div className="course-grid">
                    {loading ? (
                        <div className="col-span-full flex justify-center p-12">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                        </div>
                    ) : courses.length === 0 ? (
                        <p className="text-muted p-4 col-span-full text-center">No transformation programs available at the moment.</p>
                    ) : (
                        courses.map((course, idx) => (
                            <div className="course-card card animate-fade-up" key={course.id} style={{ animationDelay: `${idx * 100}ms` }} onClick={() => navigate(`/course/${course.id}`)}>
                                <div className="course-card-img-box relative overflow-hidden">
                                    <div className="course-card-img transition-transform duration-500 hover:scale-110" style={course.image_url ? { backgroundImage: `url(${course.image_url})`, backgroundSize: 'cover', backgroundPosition: 'center', height: '200px' } : { height: '200px', backgroundColor: '#F1F5F9' }}></div>
                                    <div className="course-badge absolute top-3 right-3 glass-panel px-3 py-1 rounded-full text-xs font-bold">{course.category || 'Soft Skill'}</div>
                                </div>
                                <div className="course-card-body p-6">
                                    <h3 className="course-card-title text-xl mb-2 line-clamp-1">{course.title}</h3>
                                    <p className="course-card-instructor text-muted text-sm mb-4">{course.instructor || 'Hexoria Expert'}</p>
                                    <div className="course-card-footer flex justify-between items-center border-t pt-4">
                                        <span className="course-card-price font-bold text-primary text-xl">${course.price}</span>
                                        <div className="course-card-rating flex items-center gap-1 text-accent font-bold">
                                            <Star size={14} fill="currentColor" /> {course.rating || '4.9'}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </section>
        </div>
    );
}
