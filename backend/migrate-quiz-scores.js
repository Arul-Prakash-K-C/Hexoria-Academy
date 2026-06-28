const pool = require('./src/config/db');

async function migrate() {
    try {
        await pool.query('ALTER TABLE lesson_progress ADD COLUMN IF NOT EXISTS quiz_score INT');
        await pool.query('ALTER TABLE lesson_progress ADD COLUMN IF NOT EXISTS quiz_total INT');
        await pool.query('ALTER TABLE certificates ADD COLUMN IF NOT EXISTS quiz_score INT DEFAULT 0');
        await pool.query('ALTER TABLE certificates ADD COLUMN IF NOT EXISTS quiz_total INT DEFAULT 0');
        console.log('✅ Migration successful: quiz_score and quiz_total columns added.');
    } catch (e) {
        console.error('❌ Migration error:', e.message);
    }
    process.exit();
}

migrate();
