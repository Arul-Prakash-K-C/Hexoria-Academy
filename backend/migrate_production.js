const pool = require('./src/config/db');

async function migrate() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        console.log('Adding missing columns to courses table...');
        await client.query('ALTER TABLE courses ADD COLUMN IF NOT EXISTS level TEXT;');
        await client.query('ALTER TABLE courses ADD COLUMN IF NOT EXISTS requirements TEXT;');
        await client.query('ALTER TABLE courses ADD COLUMN IF NOT EXISTS target_audience TEXT;');
        await client.query('ALTER TABLE courses ADD COLUMN IF NOT EXISTS what_will_i_learn TEXT;');
        await client.query("ALTER TABLE courses ADD COLUMN IF NOT EXISTS certificate_template TEXT DEFAULT 'none';");

        console.log('Ensuring assignment tables exist...');
        // Create assignments table
        await client.query(`
            CREATE TABLE IF NOT EXISTS assignments (
                id SERIAL PRIMARY KEY,
                section_id INTEGER REFERENCES sections(id) ON DELETE CASCADE,
                title VARCHAR(255) NOT NULL,
                content TEXT,
                file_url VARCHAR(512),
                total_points INTEGER DEFAULT 10,
                pass_points INTEGER DEFAULT 5,
                order_index INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create assignment_submissions table
        await client.query(`
            CREATE TABLE IF NOT EXISTS assignment_submissions (
                id SERIAL PRIMARY KEY,
                assignment_id INTEGER REFERENCES assignments(id) ON DELETE CASCADE,
                student_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                file_url VARCHAR(512),
                submission_text TEXT,
                status VARCHAR(20) DEFAULT 'Pending', -- Pending, Graded
                score INTEGER,
                feedback TEXT,
                submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                graded_at TIMESTAMP,
                UNIQUE(student_id, assignment_id)
            )
        `);

        await client.query('COMMIT');
        console.log('Migration successful: All columns and tables are up to date.');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Migration failed:', err.message);
    } finally {
        client.release();
        process.exit();
    }
}

migrate();
