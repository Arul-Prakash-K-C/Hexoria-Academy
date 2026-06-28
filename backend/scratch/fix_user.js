const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../src/routes/user.js');
let content = fs.readFileSync(filePath, 'utf8');

const newRoutes = `
// --- CHECKOUT ROUTES ---

// @route   POST api/user/checkout
// @desc    Process checkout and enroll user in cart items
router.post('/checkout', auth, async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        
        // Fetch cart items
        const cartItems = await client.query(
            'SELECT c.id, c.price, c.title FROM cart_items ci JOIN courses c ON ci.course_id = c.id WHERE ci.user_id = $1',
            [req.user.id]
        );
        
        if (cartItems.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'Cart is empty' });
        }
        
        // Enroll and create payments
        for (let item of cartItems.rows) {
            // Check if already enrolled
            const check = await client.query('SELECT * FROM enrollments WHERE user_id = $1 AND course_id = $2', [req.user.id, item.id]);
            if (check.rows.length === 0) {
                // Enroll
                await client.query('INSERT INTO enrollments (user_id, course_id, student_id) VALUES ($1, $2, $1)', [req.user.id, item.id]);
                
                // Add Payment record
                await client.query(
                    'INSERT INTO payments (user_id, course_id, amount, transaction_id) VALUES ($1, $2, $3, $4)',
                    [req.user.id, item.id, item.price || 0, 'txn_' + Date.now()]
                );
                
                // Add notification
                await client.query(
                    'INSERT INTO notifications (user_id, type, title, message) VALUES ($1, $2, $3, $4)',
                    [req.user.id, 'payment', 'Payment successful', \`Your purchase for \${item.title} was successful.\`]
                );
            }
        }
        
        // Clear cart
        await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
        
        await client.query('COMMIT');
        res.json({ success: true, message: 'Checkout completed successfully' });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error(err.message);
        res.status(500).send('Server Error');
    } finally {
        client.release();
    }
});

// --- NOTIFICATION ROUTES ---

// @route   GET api/user/notifications
// @desc    Get user notifications
router.get('/notifications', auth, async (req, res) => {
    try {
        const notifications = await pool.query(
            'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC',
            [req.user.id]
        );
        res.json(notifications.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT api/user/notifications/:id/read
// @desc    Mark notification as read
router.put('/notifications/:id/read', auth, async (req, res) => {
    try {
        await pool.query('UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
        res.json({ success: true });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT api/user/notifications/read-all
// @desc    Mark all notifications as read
router.put('/notifications/read-all', auth, async (req, res) => {
    try {
        await pool.query('UPDATE notifications SET is_read = true WHERE user_id = $1', [req.user.id]);
        res.json({ success: true });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});
`;

if (!content.includes('api/user/checkout')) {
    content = content.replace('module.exports = router;', newRoutes + '\nmodule.exports = router;');
    fs.writeFileSync(filePath, content);
    console.log("Successfully injected checkout and notification routes.");
} else {
    console.log("Routes already exist.");
}
