const pool = require('../src/config/db');

async function migrate() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS wishlist_items (
                id SERIAL PRIMARY KEY,
                user_id INT REFERENCES users(id) ON DELETE CASCADE,
                course_id INT REFERENCES courses(id) ON DELETE CASCADE,
                added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, course_id)
            );
        `);
        console.log('Wishlist table created successfully');
        process.exit(0);
    } catch (err) {
        console.error('Error creating wishlist table:', err);
        process.exit(1);
    }
}

migrate();
