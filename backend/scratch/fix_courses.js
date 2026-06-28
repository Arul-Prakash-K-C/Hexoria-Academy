const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../src/routes/courses.js');
let content = fs.readFileSync(filePath, 'utf8');

const newPutRoute = `router.put('/:id', auth, async (req, res) => {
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
            \`UPDATE courses 
             SET title = COALESCE($1, title), category = COALESCE($2, category), price = COALESCE($3, price), 
                 description = COALESCE($4, description), status = COALESCE($5, status), image_url = COALESCE($6, image_url),
                 level = COALESCE($7, level), requirements = COALESCE($8, requirements), target_audience = COALESCE($9, target_audience),
                 what_will_i_learn = COALESCE($10, what_will_i_learn), certificate_template = COALESCE($11, certificate_template)
             WHERE id = $12 RETURNING *\`,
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
                    await client.query('UPDATE sections SET title = $1, order_index = $2 WHERE id = $3', [section.title || \`Section \${sIndex + 1}\`, sIndex, sectionId]);
                } else {
                    const sectionInsert = await client.query('INSERT INTO sections (course_id, title, order_index) VALUES ($1, $2, $3) RETURNING id', [courseId, section.title || \`Section \${sIndex + 1}\`, sIndex]);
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
                                await client.query('UPDATE lessons SET title = $1, video_url = $2, order_index = $3 WHERE id = $4', [item.title || \`Lesson \${lIndex + 1}\`, item.link || '', lIndex, item.id]);
                            } else {
                                await client.query('INSERT INTO lessons (section_id, title, video_url, order_index) VALUES ($1, $2, $3, $4)', [sectionId, item.title || \`Lesson \${lIndex + 1}\`, item.link || '', lIndex]);
                            }
                        } else if (item.type === 'quiz') {
                            let quizId = item.id;
                            if (quizId) {
                                await client.query('UPDATE quizzes SET title = $1, order_index = $2 WHERE id = $3', [item.title || \`Quiz \${lIndex + 1}\`, lIndex, quizId]);
                                await client.query('DELETE FROM quiz_questions WHERE quiz_id = $1', [quizId]); 
                            } else {
                                const quizInsert = await client.query('INSERT INTO quizzes (section_id, title, order_index) VALUES ($1, $2, $3) RETURNING id', [sectionId, item.title || \`Quiz \${lIndex + 1}\`, lIndex]);
                                quizId = quizInsert.rows[0].id;
                            }
                            if (item.quizQuestions && Array.isArray(item.quizQuestions)) {
                                for (let q of item.quizQuestions) {
                                    await client.query('INSERT INTO quiz_questions (quiz_id, question_text, correct_answer, options) VALUES ($1, $2, $3, $4)', [quizId, q.question || q.question_text, q.correct?.toString() || q.correct_answer || '0', JSON.stringify(q.options || [])]);
                                }
                            }
                        } else if (item.type === 'assignment') {
                            if (item.id) {
                                await client.query('UPDATE assignments SET title = $1, content = $2, total_points = $3, pass_points = $4, order_index = $5 WHERE id = $6', [item.title || \`Assignment \${lIndex + 1}\`, item.content || '', parseInt(item.totalPoints) || 10, parseInt(item.passPoints) || 5, lIndex, item.id]);
                            } else {
                                await client.query('INSERT INTO assignments (section_id, title, content, total_points, pass_points, order_index) VALUES ($1, $2, $3, $4, $5, $6)', [sectionId, item.title || \`Assignment \${lIndex + 1}\`, item.content || '', parseInt(item.totalPoints) || 10, parseInt(item.passPoints) || 5, lIndex]);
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
});`;

const startIdx = content.indexOf(`router.put('/:id', auth, async (req, res) => {`);
const endIdx = content.indexOf(`// @route   DELETE api/courses/:id`);

if (startIdx !== -1 && endIdx !== -1) {
    content = content.substring(0, startIdx) + newPutRoute + '\n\n' + content.substring(endIdx);
    fs.writeFileSync(filePath, content);
    console.log("Successfully replaced PUT route.");
} else {
    console.error("Could not find start/end indices.");
}
