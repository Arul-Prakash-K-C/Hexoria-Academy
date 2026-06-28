const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const { generateSignedUrl } = require('../config/s3');

// @route   GET api/learn/my-courses
// @desc    Get all courses the logged-in student is enrolled in
// @access  Private (Student)
router.get('/my-courses', auth, async (req, res) => {
    try {
        const studentId = req.user.id;
        const myCourses = await pool.query(`
            SELECT c.id, c.title, c.image_url, c.instructor_id, u.full_name as instructor, e.progress_percentage
            FROM enrollments e
            JOIN courses c ON e.course_id = c.id
            LEFT JOIN users u ON c.instructor_id = u.id
            WHERE e.student_id = $1
            ORDER BY e.enrolled_at DESC
        `, [studentId]);

        // Sign images
        for (let course of myCourses.rows) {
            course.image_url = await generateSignedUrl(course.image_url);
        }

        res.json(myCourses.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/learn/my-certificates
// @desc    Get all certificates earned by the logged-in user
// @access  Private
router.get('/my-certificates', auth, async (req, res) => {
    try {
        const studentId = req.user.id;
        const certs = await pool.query(`
            SELECT cert.certificate_code, cert.issued_at, c.title as course_title, u.full_name as instructor
            FROM certificates cert
            JOIN courses c ON cert.course_id = c.id
            LEFT JOIN users u ON c.instructor_id = u.id
            WHERE cert.user_id = $1
            ORDER BY cert.issued_at DESC
        `, [studentId]);
        res.json(certs.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/learn/:courseId/enroll
// @desc    Enroll logged-in user in a course
// @access  Private (Student)
router.post('/:courseId/enroll', auth, async (req, res) => {
    try {
        const { courseId } = req.params;
        const studentId = req.user.id;

        // Check if course exists and is published
        const courseRes = await pool.query("SELECT * FROM courses WHERE id = $1 AND status = 'Published'", [courseId]);
        if (courseRes.rows.length === 0) {
            return res.status(404).json({ message: 'Course not found or not available' });
        }

        // Check if already enrolled
        const checkEnrolled = await pool.query('SELECT * FROM enrollments WHERE student_id = $1 AND course_id = $2', [studentId, courseId]);
        if (checkEnrolled.rows.length > 0) {
            const enrollment = checkEnrolled.rows[0];
            if (enrollment.progress_percentage === 100) {
                return res.status(400).json({ message: 'You have already completed this course!' });
            }
            return res.status(400).json({ message: 'Already enrolled in this course' });
        }

        const newEnrollment = await pool.query(
            'INSERT INTO enrollments (student_id, course_id, progress_percentage) VALUES ($1, $2, 0) RETURNING *',
            [studentId, courseId]
        );

        // Update students_enrolled count in courses table
        await pool.query('UPDATE courses SET students_enrolled = students_enrolled + 1 WHERE id = $1', [courseId]);

        res.json(newEnrollment.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/learn/:courseId
// @desc    Get course curriculum and student progress
// @access  Private
router.get('/:courseId', auth, async (req, res) => {
    try {
        const { courseId } = req.params;
        const studentId = req.user.id;

        // Verify enrollment
        const enrollCheck = await pool.query('SELECT * FROM enrollments WHERE student_id = $1 AND course_id = $2', [studentId, courseId]);
        if (enrollCheck.rows.length === 0) {
            return res.status(403).json({ message: 'You must enroll first' });
        }
        const enrollment = enrollCheck.rows[0];

        // Get Course Info
        const courseRes = await pool.query("SELECT title, description, instructor_id, image_url FROM courses WHERE id = $1 AND status = 'Published'", [courseId]);
        
        if (courseRes.rows.length === 0) {
            return res.status(404).json({ message: 'Course not found or is not currently available.' });
        }

        const course = courseRes.rows[0];
        if (course.image_url) {
            course.image_url = await generateSignedUrl(course.image_url);
        }

        // Get Sections
        const sectionsRes = await pool.query('SELECT id, title, order_index FROM sections WHERE course_id = $1 ORDER BY order_index', [courseId]);
        const sections = sectionsRes.rows;

        // Get Lessons and Quizzes grouped by section
        const progressRes = await pool.query('SELECT lesson_id FROM lesson_progress WHERE user_id = $1 AND completed = TRUE', [studentId]);
        const completedLessons = progressRes.rows.map(r => r.lesson_id);

        for (let section of sections) {
            const lessonsRes = await pool.query('SELECT id, title, video_url, order_index FROM lessons WHERE section_id = $1 ORDER BY order_index', [section.id]);
            section.lessons = [];
            for (let l of lessonsRes.rows) {
                section.lessons.push({
                    ...l,
                    video_url: await generateSignedUrl(l.video_url),
                    completed: completedLessons.includes(l.id)
                });
            }

            const quizzesRes = await pool.query('SELECT id, title, order_index FROM quizzes WHERE section_id = $1 ORDER BY order_index', [section.id]);
            section.quizzes = [];
            for (let q of quizzesRes.rows) {
                const progressRes = await pool.query('SELECT completed, quiz_score, quiz_total FROM lesson_progress WHERE user_id = $1 AND lesson_id = $2', [studentId, q.id]);
                const progress = progressRes.rows[0] || { completed: false, quiz_score: null, quiz_total: null };
                
                const questionsRes = await pool.query('SELECT id, question_text, correct_answer, options FROM quiz_questions WHERE quiz_id = $1', [q.id]);
                q.questions = questionsRes.rows.map(question => {
                    let options = question.options;
                    if (typeof options === 'string') {
                        try { options = JSON.parse(options); } catch (e) { options = []; }
                    }
                    return { ...question, options: Array.isArray(options) ? options : [] };
                });

                section.quizzes.push({
                    ...q,
                    completed: progress.completed,
                    quiz_score: progress.quiz_score,
                    quiz_total: progress.quiz_total
                });
            }

            const assignmentsRes = await pool.query('SELECT id, title, content, total_points, pass_points, order_index FROM assignments WHERE section_id = $1 ORDER BY order_index', [section.id]);
            section.assignments = [];
            for (let a of assignmentsRes.rows) {
                const subRes = await pool.query('SELECT status, score, submitted_at, graded_at FROM assignment_submissions WHERE student_id = $1 AND assignment_id = $2', [studentId, a.id]);
                const submission = subRes.rows[0] || null;
                section.assignments.push({
                    ...a,
                    submission
                });
            }
        }

        res.json({
            course,
            enrollment,
            curriculum: sections
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/learn/:courseId/progress/:lessonId
// @desc    Mark a lesson as completed and recalculate course progress
// @access  Private
router.post('/:courseId/progress/:lessonId', auth, async (req, res) => {
    try {
        const { courseId, lessonId } = req.params;
        const studentId = req.user.id;
        const { score, total } = req.body; // optional quiz score

        // Mark lesson completed (upsert), also store quiz score if provided
        await pool.query(
            `INSERT INTO lesson_progress (user_id, lesson_id, completed, quiz_score, quiz_total)
             VALUES ($1, $2, TRUE, $3, $4)
             ON CONFLICT (user_id, lesson_id) DO UPDATE
             SET completed = TRUE,
                 quiz_score = CASE WHEN lesson_progress.quiz_score = 0 OR lesson_progress.quiz_score IS NULL THEN EXCLUDED.quiz_score ELSE lesson_progress.quiz_score END,
                 quiz_total = CASE WHEN lesson_progress.quiz_score = 0 OR lesson_progress.quiz_score IS NULL THEN EXCLUDED.quiz_total ELSE lesson_progress.quiz_total END`,
            [studentId, lessonId, score !== undefined ? score : null, total !== undefined ? total : null]
        );

        // Recalculate course progress
        // 1. Total Items (Lessons + Quizzes + Assignments)
        const totalItemsRes = await pool.query(
            `SELECT 
                (SELECT count(*) FROM lessons l JOIN sections s ON l.section_id = s.id WHERE s.course_id = $1) +
                (SELECT count(*) FROM quizzes q JOIN sections s ON q.section_id = s.id WHERE s.course_id = $1) +
                (SELECT count(*) FROM assignments a JOIN sections s ON a.section_id = s.id WHERE s.course_id = $1) as total`,
            [courseId]
        );
        const totalItems = parseInt(totalItemsRes.rows[0].total) || 1;

        // 2. Completed Items
        // Lessons & Quizzes are in lesson_progress
        const completedLPRes = await pool.query(
            `SELECT count(*) as completed FROM lesson_progress lp
             JOIN sections s ON (
                EXISTS (SELECT 1 FROM lessons l WHERE l.id = lp.lesson_id AND l.section_id = s.id) OR
                EXISTS (SELECT 1 FROM quizzes q WHERE q.id = lp.lesson_id AND q.section_id = s.id)
             )
             WHERE s.course_id = $1 AND lp.user_id = $2 AND lp.completed = TRUE`,
            [courseId, studentId]
        );
        const completedLP = parseInt(completedLPRes.rows[0].completed) || 0;

        // Assignments are in assignment_submissions
        const completedAssignmentsRes = await pool.query(
            `SELECT count(*) as completed FROM assignment_submissions asub
             JOIN assignments a ON asub.assignment_id = a.id
             JOIN sections s ON a.section_id = s.id
             WHERE s.course_id = $1 AND asub.student_id = $2 AND asub.status = 'Graded'`,
            [courseId, studentId]
        );
        const completedAssignments = parseInt(completedAssignmentsRes.rows[0].completed) || 0;

        const totalCompleted = completedLP + completedAssignments;
        let newProgress = Math.floor((totalCompleted / totalItems) * 100);
        if (newProgress > 100) newProgress = 100;

        await pool.query('UPDATE enrollments SET progress_percentage = $1 WHERE student_id = $2 AND course_id = $3', [newProgress, studentId, courseId]);

        res.json({ message: 'Progress updated', progress: newProgress });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/learn/:courseId/certificate
// @desc    Generate certificate if course is completed, includes quiz score
// @access  Private
router.post('/:courseId/certificate', auth, async (req, res) => {
    try {
        const { courseId } = req.params;
        const studentId = req.user.id;

        const enrollRes = await pool.query('SELECT progress_percentage FROM enrollments WHERE student_id = $1 AND course_id = $2', [studentId, courseId]);
        if (enrollRes.rows.length === 0) return res.status(403).json({ message: 'Not enrolled' });
        
        if (enrollRes.rows[0].progress_percentage < 100) {
            return res.status(400).json({ message: 'Course is not fully completed yet' });
        }

        // Calculate cumulative quiz score for all quizzes in this course
        const quizScoreRes = await pool.query(
            `SELECT 
                COALESCE(SUM(lp.quiz_score), 0) as total_score,
                COALESCE(SUM(lp.quiz_total), 0) as total_possible
             FROM lesson_progress lp
             JOIN quizzes q ON lp.lesson_id = q.id
             JOIN sections s ON q.section_id = s.id
             WHERE s.course_id = $1 AND lp.user_id = $2 AND lp.quiz_total IS NOT NULL`,
            [courseId, studentId]
        );
        const quizScore = parseInt(quizScoreRes.rows[0].total_score) || 0;
        const quizTotal = parseInt(quizScoreRes.rows[0].total_possible) || 0;

        // Calculate cumulative assignment score
        const assignmentScoreRes = await pool.query(
            `SELECT 
                COALESCE(SUM(asub.score), 0) as total_score,
                COALESCE(SUM(a.total_points), 0) as total_possible
             FROM assignments a
             JOIN assignment_submissions asub ON a.id = asub.assignment_id
             JOIN sections s ON a.section_id = s.id
             WHERE s.course_id = $1 AND asub.student_id = $2 AND asub.status = 'Graded'`,
            [courseId, studentId]
        );
        const assignmentScore = parseInt(assignmentScoreRes.rows[0].total_score) || 0;
        const assignmentTotal = parseInt(assignmentScoreRes.rows[0].total_possible) || 0;

        const finalScore = quizScore + assignmentScore;
        const finalTotal = quizTotal + assignmentTotal;

        // Check if certificate already exists
        const certCheck = await pool.query('SELECT * FROM certificates WHERE user_id = $1 AND course_id = $2', [studentId, courseId]);
        if (certCheck.rows.length > 0) {
            const existingCert = certCheck.rows[0];
            // Update score if it changed (quizzes + assignments)
            if (existingCert.quiz_score !== finalScore || existingCert.quiz_total !== finalTotal) {
                await pool.query(
                    'UPDATE certificates SET quiz_score = $1, quiz_total = $2 WHERE id = $3',
                    [finalScore, finalTotal, existingCert.id]
                );
                existingCert.quiz_score = finalScore;
                existingCert.quiz_total = finalTotal;
            }
            return res.json(existingCert);
        }

        // Generate certificate with scores
        const certCode = 'CERT-' + Math.random().toString(36).substr(2, 9).toUpperCase();
        const newCert = await pool.query(
            'INSERT INTO certificates (user_id, course_id, certificate_code, quiz_score, quiz_total) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [studentId, courseId, certCode, finalScore, finalTotal]
        );
        res.json(newCert.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/learn/certificate/:code
// @desc    Get certificate details by code
// @access  Public
router.get('/certificate/:code', async (req, res) => {
    try {
        const { code } = req.params;
        const certRes = await pool.query(`
            SELECT cert.certificate_code, cert.issued_at, cert.quiz_score, cert.quiz_total, 
                   c.id as course_id, cert.user_id,
                   c.title as course_title, c.certificate_template, u.full_name as instructor, users.full_name as student_name
            FROM certificates cert
            JOIN courses c ON cert.course_id = c.id
            LEFT JOIN users u ON c.instructor_id = u.id
            JOIN users ON cert.user_id = users.id
            WHERE cert.certificate_code = $1
        `, [code]);

        if (certRes.rows.length === 0) {
            return res.status(404).json({ message: 'Certificate not found' });
        }

        const cert = certRes.rows[0];

        // Fetch individual quiz scores
        const quizScoresRes = await pool.query(`
            SELECT q.title, lp.quiz_score, lp.quiz_total
            FROM lesson_progress lp
            JOIN quizzes q ON lp.lesson_id = q.id
            JOIN sections s ON q.section_id = s.id
            WHERE s.course_id = $1 AND lp.user_id = $2 AND lp.quiz_total IS NOT NULL
            ORDER BY s.order_index, q.order_index
        `, [cert.course_id, cert.user_id]);

        cert.individual_scores = quizScoresRes.rows;

        res.json(cert);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/learn/:courseId/assignment/:assignmentId/submit
// @desc    Submit an assignment
// @access  Student
router.post('/:courseId/assignment/:assignmentId/submit', auth, async (req, res) => {
    try {
        const { assignmentId } = req.params;
        const { submissionText, fileUrl } = req.body;
        const studentId = req.user.id;

        const submission = await pool.query(
            `INSERT INTO assignment_submissions (assignment_id, student_id, submission_text, file_url)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (student_id, assignment_id) DO UPDATE
             SET submission_text = EXCLUDED.submission_text, file_url = EXCLUDED.file_url, status = 'Pending', submitted_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [assignmentId, studentId, submissionText, fileUrl]
        );

        res.json(submission.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Server Error' });
    }
});

// @route   POST api/learn/:courseId/assignment/submission/:submissionId/grade
// @desc    Grade an assignment submission
// @access  Instructor
router.post('/:courseId/assignment/submission/:submissionId/grade', auth, async (req, res) => {
    try {
        const { submissionId } = req.params;
        const { score, feedback } = req.body;

        const submission = await pool.query(
            `UPDATE assignment_submissions 
             SET score = $1, feedback = $2, status = 'Graded', graded_at = CURRENT_TIMESTAMP
             WHERE id = $3
             RETURNING *`,
            [score, feedback, submissionId]
        );

        if (submission.rows.length === 0) {
            return res.status(404).json({ message: 'Submission not found' });
        }

        res.json(submission.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ message: 'Server Error' });
    }
});

module.exports = router;
