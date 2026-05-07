const pool = require('../src/config/db');

async function checkData() {
    try {
        const courses = await pool.query('SELECT id, title, image_url FROM courses');
        console.log('--- COURSES ---');
        console.table(courses.rows);

        const lessons = await pool.query('SELECT id, title, video_url FROM lessons');
        console.log('--- LESSONS ---');
        console.table(lessons.rows);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkData();
