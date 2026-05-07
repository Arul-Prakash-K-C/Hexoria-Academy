const pool = require('./src/config/db');

async function checkLesson() {
    try {
        const res = await pool.query('SELECT * FROM lessons WHERE title = $1', ['introduction']);
        console.log(JSON.stringify(res.rows, null, 2));
    } catch (err) {
        console.error(err.message);
    } finally {
        pool.end();
    }
}

checkLesson();
