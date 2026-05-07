const pool = require('./src/config/db');

async function checkQuiz() {
    try {
        const res = await pool.query('SELECT * FROM quizzes WHERE id = 2');
        console.log('Quiz:', JSON.stringify(res.rows, null, 2));
        
        const qRes = await pool.query('SELECT * FROM quiz_questions WHERE quiz_id = 2');
        console.log('Questions:', JSON.stringify(qRes.rows, null, 2));
    } catch (err) {
        console.error(err.message);
    } finally {
        pool.end();
    }
}

checkQuiz();
