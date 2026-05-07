const pool = require('./src/config/db');

async function checkQuestions() {
    try {
        const res = await pool.query('SELECT * FROM quiz_questions WHERE quiz_id = 1');
        console.log('Questions:', JSON.stringify(res.rows, null, 2));
    } catch (err) {
        console.error(err.message);
    } finally {
        pool.end();
    }
}

checkQuestions();
