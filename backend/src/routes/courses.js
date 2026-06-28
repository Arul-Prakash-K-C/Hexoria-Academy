const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const { generateSignedUrl } = require('../config/s3');

async function signCourseUrls(course) {
    if (!course) return course;
    if (course.image_url) {
        course.image_url = await generateSignedUrl(course.image_url);
    }
    return course;
}

async function signCurriculumUrls(sections) {
    if (!sections || !Array.isArray(sections)) return sections;
    for (let section of sections) {
        if (section.lessons && Array.isArray(section.lessons)) {
            for (let lesson of section.lessons) {
                if (lesson.video_url) {
                    lesson.video_url = await generateSignedUrl(lesson.video_url);
                }
            }
        }
    }
    return sections;
}

// =====================================================
// IMPORTANT: Specific/named routes MUST come BEFORE
// dynamic routes like /:id to avoid conflicts in Express
// =====================================================

// @route   GET api/courses
// @desc    Get all published courses with instructor names
// @access  Public
router.get('/', async (req, res) => {
    try {
        const courses = await pool.query(`
            SELECT c.*, u.full_name as instructor 
            FROM courses c 
            LEFT JOIN users u ON c.instructor_id = u.id 
            WHERE c.status = 'Published'
            ORDER BY c.created_at DESC
        `);

        // Sign URLs for each course
        const signedCourses = await Promise.all(courses.rows.map(c => signCourseUrls(c)));
        res.json(signedCourses);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/courses/instructor
// @desc    Get courses created by the logged-in instructor
// @access  Private (Instructor only)
router.get('/instructor', auth, async (req, res) => {
    if (req.user.role !== 'instructor') return res.status(403).json({ message: 'Access Denied: Instructors Only' });
    try {
        const courses = await pool.query(
            'SELECT * FROM courses WHERE instructor_id = $1 ORDER BY created_at DESC',
            [req.user.id]
        );
        const signedCourses = await Promise.all(courses.rows.map(c => signCourseUrls(c)));
        res.json(signedCourses);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/courses/instructor/students
// @desc    Get all students enrolled in an instructor's courses with progress
// @access  Private (Instructor only)
router.get('/instructor/students', auth, async (req, res) => {
    if (req.user.role !== 'instructor') return res.status(403).json({ message: 'Access Denied: Instructors Only' });
    try {
        const students = await pool.query(`
            SELECT u.id, u.full_name, u.email, c.title as course_title, c.id as course_id, e.progress_percentage, e.enrolled_at
            FROM enrollments e
            JOIN users u ON e.student_id = u.id
            JOIN courses c ON e.course_id = c.id
            WHERE c.instructor_id = $1
            ORDER BY e.enrolled_at DESC
        `, [req.user.id]);
        res.json(students.rows);
    } catch (err) {
        console.error('Error in /instructor/students:', err);
        res.status(500).json({ message: 'Server Error', error: err.message });
    }
});

// @route   GET api/courses/instructor/assignments
// @desc    Get all assignment submissions for an instructor's courses
// @access  Private (Instructor only)
router.get('/instructor/assignments', auth, async (req, res) => {
    if (req.user.role !== 'instructor') return res.status(403).json({ message: 'Access Denied: Instructors Only' });
    try {
        const submissions = await pool.query(`
            SELECT asub.*, u.full_name as student_name, a.title as assignment_title, c.title as course_title
            FROM assignment_submissions asub
            JOIN users u ON asub.student_id = u.id
            JOIN assignments a ON asub.assignment_id = a.id
            JOIN sections s ON a.section_id = s.id
            JOIN courses c ON s.course_id = c.id
            WHERE c.instructor_id = $1
            ORDER BY asub.submitted_at DESC
        `, [req.user.id]);
        res.json(submissions.rows);
    } catch (err) {
        console.error('Error in /instructor/assignments:', err);
        res.status(500).json({ message: 'Server Error', error: err.message });
    }
});

// @route   GET api/courses/quiz/:quizId
// @desc    Get a quiz and its questions
// @access  Private
router.get('/quiz/:quizId', auth, async (req, res) => {
    try {
        const { quizId } = req.params;
        const quizRes = await pool.query('SELECT * FROM quizzes WHERE id = $1', [quizId]);
        if (quizRes.rows.length === 0) return res.status(404).json({ message: 'Quiz not found' });
        
        const questionsRes = await pool.query('SELECT * FROM quiz_questions WHERE quiz_id = $1', [quizId]);
        
        res.json({
            ...quizRes.rows[0],
            questions: questionsRes.rows
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/courses/quiz/:quizId/questions
// @desc    Set questions for a quiz (replaces all existing)
// @access  Private (Instructor only)
router.post('/quiz/:quizId/questions', auth, async (req, res) => {
    if (req.user.role !== 'instructor') return res.status(403).json({ message: 'Access Denied: Instructors Only' });
    const client = await pool.connect();
    try {
        const { quizId } = req.params;
        const { questions } = req.body;
        
        await client.query('BEGIN');
        await client.query('DELETE FROM quiz_questions WHERE quiz_id = $1', [quizId]);

        if (questions && questions.length > 0) {
            for (let q of questions) {
                await client.query(
                    'INSERT INTO quiz_questions (quiz_id, question_text, correct_answer, options) VALUES ($1, $2, $3, $4)',
                    [quizId, q.question_text, q.correct_answer, JSON.stringify(q.options)]
                );
            }
        }

        await client.query('COMMIT');
        res.json({ message: 'Quiz questions saved successfully' });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Error saving quiz questions:", err.message);
        res.status(500).send('Server Error');
    } finally {
        client.release();
    }
});

// @route   POST api/courses
// @desc    Create a new course (Draft/Pending)
// @access  Private (Instructor only)
router.post('/', auth, async (req, res) => {
    if (req.user.role !== 'instructor' && req.user.role !== 'admin') return res.status(403).json({ message: 'Access Denied' });
    const client = await pool.connect();
    try {
        console.log("RECEIVED COURSE SAVE REQUEST:", req.body);
        const { title, category, price, description, status, image_url, curriculum, level, requirements, target_audience, what_will_i_learn, certificate_template } = req.body;
        
        if (!title) return res.status(400).json({ details: 'Course title is required' });
        if (!category) return res.status(400).json({ details: 'Course category is required' });

        // Validate status based on role
        let allowedStatuses;
        if (req.user.role === 'admin') {
            allowedStatuses = ['Draft', 'Pending', 'Published'];
        } else {
            allowedStatuses = ['Draft', 'Pending']; // Instructors must go through review
        }
        const validStatus = allowedStatuses.includes(status) ? status : 'Draft';

        let validPrice = 0.00;
        if (price !== undefined && price !== null && price !== '') {
            validPrice = parseFloat(price);
            if (isNaN(validPrice)) validPrice = 0.00;
        }

        await client.query('BEGIN');

        const newCourse = await client.query(
            'INSERT INTO courses (title, category, price, description, instructor_id, status, image_url, level, requirements, target_audience, what_will_i_learn, certificate_template) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *',
            [title, category, validPrice, description || '', req.user.id, validStatus, image_url || '', level || '', requirements || '', target_audience || '', what_will_i_learn || '', certificate_template || 'none']
        );
        
        const courseId = newCourse.rows[0].id;

        if (curriculum && Array.isArray(curriculum)) {
            for (let sIndex = 0; sIndex < curriculum.length; sIndex++) {
                const section = curriculum[sIndex];
                const sectionInsert = await client.query(
                    'INSERT INTO sections (course_id, title, order_index) VALUES ($1, $2, $3) RETURNING id',
                    [courseId, section.title || `Section ${sIndex + 1}`, sIndex]
                );
                const sectionId = sectionInsert.rows[0].id;

                if (section.items && Array.isArray(section.items)) {
                    for (let lIndex = 0; lIndex < section.items.length; lIndex++) {
                        const item = section.items[lIndex];
                        if (item.type === 'video' || item.type === 'doc') {
                            await client.query(
                                'INSERT INTO lessons (section_id, title, video_url, order_index) VALUES ($1, $2, $3, $4)',
                                [sectionId, item.title || `Lesson ${lIndex + 1}`, item.link || '', lIndex]
                            );
                        } else if (item.type === 'quiz') {
                            const quizInsert = await client.query(
                                'INSERT INTO quizzes (section_id, title, order_index) VALUES ($1, $2, $3) RETURNING id',
                                [sectionId, item.title || `Quiz ${lIndex + 1}`, lIndex]
                            );
                            const quizId = quizInsert.rows[0].id;

                            if (item.quizQuestions && Array.isArray(item.quizQuestions)) {
                                for (let q of item.quizQuestions) {
                                    await client.query(
                                        'INSERT INTO quiz_questions (quiz_id, question_text, correct_answer, options) VALUES ($1, $2, $3, $4)',
                                        [quizId, q.question || q.question_text, q.correct?.toString() || q.correct_answer || '0', JSON.stringify(q.options || [])]
                                    );
                                }
                            }
                        } else if (item.type === 'assignment') {
                            await client.query(
                                'INSERT INTO assignments (section_id, title, content, total_points, pass_points, order_index) VALUES ($1, $2, $3, $4, $5, $6)',
                                [sectionId, item.title || `Assignment ${lIndex + 1}`, item.content || '', parseInt(item.totalPoints) || 10, parseInt(item.passPoints) || 5, lIndex]
                            );
                        }
                    }
                }
            }
        }

        await client.query('COMMIT');
        res.json(newCourse.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("POSTGRES COURSE INSERT ERROR: ", err.message);
        res.status(500).json({ message: 'Server Error', details: err.message });
    } finally {
        client.release();
    }
});

// =====================================================
// Dynamic routes (/:id) MUST come AFTER all named routes
// =====================================================

// @route   GET api/courses/:id
// @desc    Get single course details with full curriculum
// @access  Public
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const courseRes = await pool.query(`
            SELECT c.*, u.full_name as instructor 
            FROM courses c 
            LEFT JOIN users u ON c.instructor_id = u.id 
            WHERE c.id = $1
        `, [id]);

        if (courseRes.rows.length === 0) {
            return res.status(404).json({ message: 'Course not found' });
        }

        const course = courseRes.rows[0];
        await signCourseUrls(course);

        const sectionsRes = await pool.query('SELECT id, title, order_index FROM sections WHERE course_id = $1 ORDER BY order_index', [id]);
        const sections = sectionsRes.rows;

        for (let section of sections) {
            // Fetch Lessons
            const lessonsRes = await pool.query('SELECT id, title, duration, order_index, video_url FROM lessons WHERE section_id = $1 ORDER BY order_index', [section.id]);
            section.lessons = lessonsRes.rows;

            // Fetch Quizzes with Questions
            const quizzesRes = await pool.query('SELECT id, title, order_index FROM quizzes WHERE section_id = $1 ORDER BY order_index', [section.id]);
            for (let quiz of quizzesRes.rows) {
                const questionsRes = await pool.query('SELECT * FROM quiz_questions WHERE quiz_id = $1', [quiz.id]);
                quiz.questions = questionsRes.rows;
            }
            section.quizzes = quizzesRes.rows;

            // Fetch Assignments
            const assignmentsRes = await pool.query('SELECT * FROM assignments WHERE section_id = $1 ORDER BY order_index', [section.id]);
            section.assignments = assignmentsRes.rows;
        }

        await signCurriculumUrls(sections);

        res.json({
            ...course,
            curriculum: sections
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/courses/:courseId/curriculum
// @desc    Get course curriculum (sections + quizzes) for instructor
// @access  Private (Instructor only)
router.get('/:courseId/curriculum', auth, async (req, res) => {
    if (req.user.role !== 'instructor') return res.status(403).json({ message: 'Access Denied: Instructors Only' });
    try {
        const { courseId } = req.params;
        const sectionsRes = await pool.query('SELECT id, title, order_index FROM sections WHERE course_id = $1 ORDER BY order_index', [courseId]);
        const sections = sectionsRes.rows;
        
        for (let section of sections) {
            const quizzesRes = await pool.query('SELECT id, title, order_index FROM quizzes WHERE section_id = $1 ORDER BY order_index', [section.id]);
            section.quizzes = quizzesRes.rows;
        }

        res.json(sections);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

router.put('/:id', auth, async (req, res) => {
    if (req.user.role !== 'instructor' && req.user.role !== 'admin') return res.status(403).json({ message: 'Access Denied' });
    const client = await pool.connect();
    try {
        const { title, category, price, description, status, image_url, level, requirements, target_audience, what_will_i_learn, certificate_template } = req.body;
        const validPrice = price !== undefined && price !== '' ? parseFloat(price) : null;
        
        const courseCheck = await pool.query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
        if (courseCheck.rows.length === 0) return res.status(404).json({ message: 'Course not found' });
        
        // Instructors can only edit their own courses
        if (req.user.role === 'instructor' && courseCheck.rows[0].instructor_id !== req.user.id) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        let finalStatus = status;
        if (req.user.role === 'instructor' && status === 'Published') {
            finalStatus = 'Pending';
        }

        await client.query('BEGIN');

        const updatedCourse = await client.query(
            `UPDATE courses 
             SET title = COALESCE($1, title), category = COALESCE($2, category), price = COALESCE($3, price), 
                 description = COALESCE($4, description), status = COALESCE($5, status), image_url = COALESCE($6, image_url),
                 level = COALESCE($7, level), requirements = COALESCE($8, requirements), target_audience = COALESCE($9, target_audience),
                 what_will_i_learn = COALESCE($10, what_will_i_learn), certificate_template = COALESCE($11, certificate_template)
             WHERE id = $12 RETURNING *`,
            [title, category, validPrice, description, finalStatus, image_url, level, requirements, target_audience, what_will_i_learn, certificate_template, req.params.id]
        );

        const { curriculum } = req.body;
        if (curriculum && Array.isArray(curriculum)) {
            const courseId = req.params.id;
            
            // Get existing sections to find what to delete
            const existingSections = await client.query('SELECT id FROM sections WHERE course_id = $1', [courseId]);
            const existingSectionIds = existingSections.rows.map(row => row.id);
            const incomingSectionIds = curriculum.filter(s => s.id).map(s => s.id);
            const sectionsToDelete = existingSectionIds.filter(id => !incomingSectionIds.includes(id));
            
            if (sectionsToDelete.length > 0) {
                await client.query('DELETE FROM sections WHERE id = ANY($1::int[])', [sectionsToDelete]);
            }
            
            // Process curriculum
            for (let sIndex = 0; sIndex < curriculum.length; sIndex++) {
                const section = curriculum[sIndex];
                let sectionId = section.id;
                
                if (sectionId) {
                    await client.query('UPDATE sections SET title = $1, order_index = $2 WHERE id = $3', [section.title || `Section ${sIndex + 1}`, sIndex, sectionId]);
                } else {
                    const sectionInsert = await client.query('INSERT INTO sections (course_id, title, order_index) VALUES ($1, $2, $3) RETURNING id', [courseId, section.title || `Section ${sIndex + 1}`, sIndex]);
                    sectionId = sectionInsert.rows[0].id;
                }

                if (section.items && Array.isArray(section.items)) {
                    
                    const existingLessons = await client.query('SELECT id FROM lessons WHERE section_id = $1', [sectionId]);
                    const existingQuizzes = await client.query('SELECT id FROM quizzes WHERE section_id = $1', [sectionId]);
                    const existingAssignments = await client.query('SELECT id FROM assignments WHERE section_id = $1', [sectionId]);
                    
                    const incLessons = section.items.filter(i => (i.type === 'video' || i.type === 'doc') && i.id).map(i => i.id);
                    const incQuizzes = section.items.filter(i => i.type === 'quiz' && i.id).map(i => i.id);
                    const incAssignments = section.items.filter(i => i.type === 'assignment' && i.id).map(i => i.id);
                    
                    const delLessons = existingLessons.rows.map(r=>r.id).filter(id => !incLessons.includes(id));
                    const delQuizzes = existingQuizzes.rows.map(r=>r.id).filter(id => !incQuizzes.includes(id));
                    const delAssignments = existingAssignments.rows.map(r=>r.id).filter(id => !incAssignments.includes(id));
                    
                    if (delLessons.length > 0) await client.query('DELETE FROM lessons WHERE id = ANY($1::int[])', [delLessons]);
                    if (delQuizzes.length > 0) await client.query('DELETE FROM quizzes WHERE id = ANY($1::int[])', [delQuizzes]);
                    if (delAssignments.length > 0) await client.query('DELETE FROM assignments WHERE id = ANY($1::int[])', [delAssignments]);

                    for (let lIndex = 0; lIndex < section.items.length; lIndex++) {
                        const item = section.items[lIndex];
                        if (item.type === 'video' || item.type === 'doc') {
                            if (item.id) {
                                await client.query('UPDATE lessons SET title = $1, video_url = $2, order_index = $3 WHERE id = $4', [item.title || `Lesson ${lIndex + 1}`, item.link || '', lIndex, item.id]);
                            } else {
                                await client.query('INSERT INTO lessons (section_id, title, video_url, order_index) VALUES ($1, $2, $3, $4)', [sectionId, item.title || `Lesson ${lIndex + 1}`, item.link || '', lIndex]);
                            }
                        } else if (item.type === 'quiz') {
                            let quizId = item.id;
                            if (quizId) {
                                await client.query('UPDATE quizzes SET title = $1, order_index = $2 WHERE id = $3', [item.title || `Quiz ${lIndex + 1}`, lIndex, quizId]);
                                await client.query('DELETE FROM quiz_questions WHERE quiz_id = $1', [quizId]); 
                            } else {
                                const quizInsert = await client.query('INSERT INTO quizzes (section_id, title, order_index) VALUES ($1, $2, $3) RETURNING id', [sectionId, item.title || `Quiz ${lIndex + 1}`, lIndex]);
                                quizId = quizInsert.rows[0].id;
                            }
                            if (item.quizQuestions && Array.isArray(item.quizQuestions)) {
                                for (let q of item.quizQuestions) {
                                    await client.query('INSERT INTO quiz_questions (quiz_id, question_text, correct_answer, options) VALUES ($1, $2, $3, $4)', [quizId, q.question || q.question_text, q.correct?.toString() || q.correct_answer || '0', JSON.stringify(q.options || [])]);
                                }
                            }
                        } else if (item.type === 'assignment') {
                            if (item.id) {
                                await client.query('UPDATE assignments SET title = $1, content = $2, total_points = $3, pass_points = $4, order_index = $5 WHERE id = $6', [item.title || `Assignment ${lIndex + 1}`, item.content || '', parseInt(item.totalPoints) || 10, parseInt(item.passPoints) || 5, lIndex, item.id]);
                            } else {
                                await client.query('INSERT INTO assignments (section_id, title, content, total_points, pass_points, order_index) VALUES ($1, $2, $3, $4, $5, $6)', [sectionId, item.title || `Assignment ${lIndex + 1}`, item.content || '', parseInt(item.totalPoints) || 10, parseInt(item.passPoints) || 5, lIndex]);
                            }
                        }
                    }
                }
            }
        }

        await client.query('COMMIT');
        res.json(updatedCourse.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        console.error(err.message);
        res.status(500).send('Server Error');
    } finally {
        client.release();
    }
});

// @route   DELETE api/courses/:id
// @desc    Delete a course (instructor can only delete their own)
// @access  Private (Instructor only)
router.delete('/:id', auth, async (req, res) => {
    if (req.user.role !== 'instructor') return res.status(403).json({ message: 'Access Denied: Instructors Only' });
    try {
        const courseCheck = await pool.query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
        if (courseCheck.rows.length === 0) return res.status(404).json({ message: 'Course not found' });
        if (courseCheck.rows[0].instructor_id !== req.user.id) return res.status(401).json({ message: 'Unauthorized' });

        // CASCADE will delete sections, lessons, quizzes, enrollments etc.
        await pool.query('DELETE FROM courses WHERE id = $1', [req.params.id]);
        res.json({ message: 'Course deleted successfully' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
