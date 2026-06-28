import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import './CourseListing.css';
import { Search, Filter, Star, Clock, BookOpen, Layers, Award, ShoppingCart, CheckCircle, PlayCircle } from 'lucide-react';
import { useToast } from '../context/ToastContext';

const COURSES_PER_PAGE = 9;

export default function CourseListing() {
    const { user } = useContext(AuthContext);
    const [activeCategory, setActiveCategory] = useState('All');
    const [activePage, setActivePage] = useState(1);
    const [courses, setCourses] = useState([]);
    const [enrolledCourses, setEnrolledCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeStatus, setActiveStatus] = useState('All');
    const [cartItemIds, setCartItemIds] = useState(new Set());
    const toast = useToast();

    const categories = ['All', 'Leadership', 'Communication', 'Emotional Intelligence', 'Time Management', 'Conflict Resolution', 'Public Speaking'];

    useEffect(() => {
        const fetchCourses = async () => {
            try {
                const [coursesRes, myCoursesRes, cartRes] = await Promise.all([
                    api.get('/courses'),
                    user?.token ? api.get('/learn/my-courses') : Promise.resolve({ data: [] }),
                    user?.token ? api.get('/user/cart') : Promise.resolve({ data: [] })
                ]);
                
                // Use Number for keys to ensure type matching
                const myCourseMap = new Map();
                myCoursesRes.data.forEach(mc => {
                    myCourseMap.set(Number(mc.id), Number(mc.progress_percentage));
                });

                const cartIds = new Set(cartRes.data.map(item => Number(item.id)));
                
                const combined = coursesRes.data.map(c => {
                    const progress = myCourseMap.get(Number(c.id));
                    return {
                        ...c,
                        isEnrolled: myCourseMap.has(Number(c.id)),
                        isMastered: progress === 100
                    };
                });

                setCourses(combined);
                setEnrolledCourses(myCoursesRes.data);
                setCartItemIds(cartIds);
            } catch (error) {
                console.error("Error fetching courses:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchCourses();
    }, [user]);

    const handleAddToCart = async (courseId) => {
        if (!user) {
            toast.error("Please login to add to cart");
            return;
        }
        try {
            await api.post(`/user/cart/${courseId}`);
            setCartItemIds(prev => new Set([...prev, courseId]));
            toast.success("Added to cart!");
        } catch (error) {
            toast.error("Error adding to cart");
        }
    };

    // Filter by category and search
    const filteredCourses = courses.filter(c => {
        const matchesCategory = activeCategory === 'All' || c.category === activeCategory;
        const matchesSearch = !searchTerm || c.title.toLowerCase().includes(searchTerm.toLowerCase()) || (c.instructor && c.instructor.toLowerCase().includes(searchTerm.toLowerCase()));
        
        let matchesStatus = true;
        if (activeStatus === 'Completed') matchesStatus = c.isMastered;
        if (activeStatus === 'Not Completed') matchesStatus = !c.isMastered;

        return matchesCategory && matchesSearch && matchesStatus;
    });

    // Pagination
    const totalPages = Math.max(1, Math.ceil(filteredCourses.length / COURSES_PER_PAGE));
    const paginatedCourses = filteredCourses.slice((activePage - 1) * COURSES_PER_PAGE, activePage * COURSES_PER_PAGE);

    // Reset page when filter changes
    useEffect(() => { setActivePage(1); }, [activeCategory, searchTerm, activeStatus]);

    const handlePageChange = (page) => {
        setActivePage(page);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (loading) {
        return (
            <div className="container p-20 flex flex-col items-center justify-center gap-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                <p className="text-muted font-medium">Curating programs...</p>
            </div>
        );
    }

    return (
        <div className="course-listing-page container py-8">
            <div className="listing-header mb-12">
                <div className="flex items-center gap-2 text-primary font-bold mb-2">
                    <Layers size={20} />
                    <span>Hexoria Catalog</span>
                </div>
                <h1 className="page-title text-4xl mb-6">Master Your <span className="text-primary">Soft Skills</span></h1>
                <div className="search-bar-container glass-panel">
                    <Search className="search-icon text-muted" size={20} />
                    <input
                        type="text"
                        className="search-input"
                        placeholder="Search for programs or mentors..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="listing-content">
                {/* Sidebar Filters */}
                <aside className="filter-sidebar">
                    <div className="card p-6">
                        <div className="sidebar-header flex items-center gap-2 mb-6">
                            <Filter size={18} className="text-primary" />
                            <h2 className="text-lg font-bold">Refine Search</h2>
                        </div>
                        <div className="filter-group mb-8">
                            <h3 className="filter-title text-sm font-semibold uppercase tracking-wider text-muted mb-4">Core Disciplines</h3>
                            <ul className="filter-list flex flex-col gap-1">
                                {categories.map(category => (
                                    <li
                                        key={category}
                                        className={`filter-item ${activeCategory === category ? 'active' : ''}`}
                                        onClick={() => setActiveCategory(category)}
                                    >
                                        {category}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="filter-group">
                            <h3 className="filter-title text-sm font-semibold uppercase tracking-wider text-muted mb-4">Mastery Status</h3>
                            <ul className="filter-list flex flex-col gap-1">
                                {['All', 'Completed', 'Not Completed'].map(status => (
                                    <li
                                        key={status}
                                        className={`filter-item ${activeStatus === status ? 'active' : ''}`}
                                        onClick={() => setActiveStatus(status)}
                                    >
                                        {status}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </aside>

                {/* Course Grid */}
                <main className="course-grid-container">
                    <div className="flex justify-between items-center mb-6">
                        <div className="text-sm text-muted font-medium">
                            Showing <span className="text-dark font-bold">{filteredCourses.length}</span> transformation programs
                        </div>
                        <div className="text-xs glass-panel px-3 py-1 rounded-full font-bold">Premium Catalog</div>
                    </div>

                    <div className="courses-grid">
                        {paginatedCourses.length === 0 ? (
                            <div className="text-muted p-20 col-span-full text-center glass-panel rounded-3xl">
                                <BookOpen size={60} className="mb-4 mx-auto opacity-20" />
                                <h3 className="text-xl font-bold mb-2 text-dark">No programs found</h3>
                                <p>Try adjusting your filters or search term to find what you're looking for.</p>
                            </div>
                        ) : (
                            paginatedCourses.map((course, index) => (
                                <div
                                    className="course-card card animate-fade-up overflow-hidden"
                                    key={course.id}
                                    style={{ animationDelay: `${index * 60}ms` }}
                                >
                                    <div className="course-img-placeholder relative h-48" style={course.image_url ? { backgroundImage: `url(${course.image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { backgroundColor: '#F1F5F9' }}>
                                        {!course.image_url && <BookOpen size={32} className="opacity-10 absolute inset-0 m-auto" />}
                                        <div className="course-category absolute top-4 left-4 glass-panel px-3 py-1 rounded-full text-xs font-bold text-dark">{course.category || 'Soft Skill'}</div>
                                    </div>
                                    <div className="course-content p-6">
                                        <h3 className="course-title text-lg font-bold mb-2 line-clamp-2">{course.title}</h3>
                                        <p className="course-instructor text-sm text-muted mb-4">Mentor: <span className="text-primary font-medium">{course.instructor || 'Hexoria Expert'}</span></p>
                                        
                                        <div className="course-meta flex gap-4 text-xs font-semibold text-muted mb-6">
                                            {course.rating > 0 && (
                                                <span className="flex items-center gap-1"><Star size={14} className="text-primary" fill="currentColor" /> {course.rating}</span>
                                            )}
                                            {course.hours > 0 && (
                                                <span className="flex items-center gap-1"><Clock size={14} /> {course.hours}h content</span>
                                            )}
                                            {course.isMastered && (
                                                <span className="flex items-center gap-1 text-primary"><Award size={14} /> Mastered</span>
                                            )}
                                        </div>

                                        <div className="course-footer flex flex-col gap-3 border-t pt-4">
                                            <div className="flex items-center justify-between">
                                                <div className="course-price text-xl font-bold text-dark">
                                                    {course.isEnrolled ? (
                                                        <span className="text-sm uppercase tracking-tighter opacity-50">Purchased</span>
                                                    ) : (
                                                        Number(course.price) > 0 ? `$${Number(course.price).toFixed(2)}` : 'Complimentary'
                                                    )}
                                                </div>
                                                
                                                {!course.isEnrolled && (
                                                    <button 
                                                        className={`btn-icon ${cartItemIds.has(course.id) ? 'text-primary bg-primary/10' : 'text-muted hover:text-primary'}`}
                                                        onClick={() => !cartItemIds.has(course.id) && handleAddToCart(course.id)}
                                                        title={cartItemIds.has(course.id) ? "In Cart" : "Add to Cart"}
                                                    >
                                                        {cartItemIds.has(course.id) ? <CheckCircle size={20} /> : <ShoppingCart size={20} />}
                                                    </button>
                                                )}
                                            </div>

                                            <div className="flex gap-2">
                                                {course.isMastered ? (
                                                    <>
                                                        <Link 
                                                            to={`/course/${course.id}`} 
                                                            className="btn btn-secondary flex-1 px-4 py-2 text-xs rounded-xl flex items-center justify-center gap-1"
                                                        >
                                                            <PlayCircle size={14} /> View Preview
                                                        </Link>
                                                        <Link 
                                                            to={`/learn/${course.id}`} // The link to certificate usually comes from the player or a dedicated cert view
                                                            // For now I'll point to /learn or if I have a cert code I'd use that.
                                                            // In CourseListing, we don't have the cert code.
                                                            // Maybe I should just point to a general certs page or handle it in the player.
                                                            // Actually, let's see how CertificateView works.
                                                            className="btn btn-primary flex-1 px-4 py-2 text-xs rounded-xl flex items-center justify-center gap-1"
                                                            onClick={async (e) => {
                                                                e.preventDefault();
                                                                try {
                                                                    const res = await api.post(`/learn/${course.id}/certificate`);
                                                                    window.location.href = `/certificate/${res.data.certificate_code}`;
                                                                } catch (err) {
                                                                    toast.error("Error retrieving certificate");
                                                                }
                                                            }}
                                                        >
                                                            <Award size={14} /> View Certificate
                                                        </Link>
                                                    </>
                                                ) : (
                                                    <Link 
                                                        to={course.isEnrolled ? `/learn/${course.id}` : `/course/${course.id}`} 
                                                        className={`btn ${course.isEnrolled ? 'btn-secondary' : 'btn-primary'} w-full py-2 text-sm rounded-xl flex items-center justify-center gap-2`}
                                                    >
                                                        {course.isEnrolled ? 'Continue' : 'View Program'}
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="pagination flex justify-center items-center gap-2 mt-12">
                            <button
                                className="page-btn p-2 rounded-xl glass-panel disabled:opacity-30"
                                disabled={activePage === 1}
                                onClick={() => handlePageChange(activePage - 1)}
                            >
                                <Search size={18} className="rotate-180" />
                            </button>
                            {Array.from({ length: totalPages }, (_, i) => i + 1)
                                .map(item => (
                                    <button
                                        key={item}
                                        className={`page-btn w-10 h-10 rounded-xl font-bold transition-all ${activePage === item ? 'bg-primary text-white scale-110 shadow-lg' : 'glass-panel hover:bg-white'}`}
                                        onClick={() => handlePageChange(item)}
                                    >
                                        {item}
                                    </button>
                                ))
                            }
                            <button
                                className="page-btn p-2 rounded-xl glass-panel disabled:opacity-30"
                                disabled={activePage === totalPages}
                                onClick={() => handlePageChange(activePage + 1)}
                            >
                                <Search size={18} />
                            </button>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
