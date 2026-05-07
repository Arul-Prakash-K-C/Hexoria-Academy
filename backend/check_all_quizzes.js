const pool = require('./src/config/db');

async function checkAllQuizzes() {
    try {
        const res = await pool.query('SELECT * FROM quizzes');
        console.log('Quizzes:', JSON.stringify(res.rows, null, 2));
    } catch (err) {
        console.error(err.message);
    } finally {
        pool.end();
    }
}

checkAllQuizzes();
