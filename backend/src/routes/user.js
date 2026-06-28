const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');

// --- CART ROUTES ---

// @route   GET api/user/cart
// @desc    Get all items in user's cart
router.get('/cart', auth, async (req, res) => {
    try {
        const cartItems = await pool.query(`
            SELECT c.id, c.title, c.category, c.price, u.full_name as instructor, c.image_url
            FROM cart_items ci
            JOIN courses c ON ci.course_id = c.id
            LEFT JOIN users u ON c.instructor_id = u.id
            WHERE ci.user_id = $1
        `, [req.user.id]);
        res.json(cartItems.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/user/cart/:courseId
// @desc    Add course to cart
router.post('/cart/:courseId', auth, async (req, res) => {
    try {
        const { courseId } = req.params;
        await pool.query(
            'INSERT INTO cart_items (user_id, course_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [req.user.id, courseId]
        );
        res.json({ success: true, message: 'Added to cart' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE api/user/cart/:courseId
// @desc    Remove course from cart
router.delete('/cart/:courseId', auth, async (req, res) => {
    try {
        const { courseId } = req.params;
        await pool.query('DELETE FROM cart_items WHERE user_id = $1 AND course_id = $2', [req.user.id, courseId]);
        res.json({ success: true, message: 'Removed from cart' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// --- WISHLIST ROUTES ---

// @route   GET api/user/wishlist
// @desc    Get all items in user's wishlist
router.get('/wishlist', auth, async (req, res) => {
    try {
        const wishlistItems = await pool.query(`
            SELECT c.id, c.title, c.category, c.price, c.rating, u.full_name as instructor, c.image_url
            FROM wishlist_items wi
            JOIN courses c ON wi.course_id = c.id
            LEFT JOIN users u ON c.instructor_id = u.id
            WHERE wi.user_id = $1
        `, [req.user.id]);
        res.json(wishlistItems.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/user/wishlist/:courseId
// @desc    Add course to wishlist
router.post('/wishlist/:courseId', auth, async (req, res) => {
    try {
        const { courseId } = req.params;
        await pool.query(
            'INSERT INTO wishlist_items (user_id, course_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [req.user.id, courseId]
        );
        res.json({ success: true, message: 'Added to wishlist' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE api/user/wishlist/:courseId
// @desc    Remove course from wishlist
router.delete('/wishlist/:courseId', auth, async (req, res) => {
    try {
        const { courseId } = req.params;
        await pool.query('DELETE FROM wishlist_items WHERE user_id = $1 AND course_id = $2', [req.user.id, courseId]);
        res.json({ success: true, message: 'Removed from wishlist' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// --- PROFILE ROUTES ---

// @route   PUT api/user/profile
// @desc    Update user profile
router.put('/profile', auth, async (req, res) => {
    try {
        const { fullName, email } = req.body;
        const updatedUser = await pool.query(
            'UPDATE users SET full_name = COALESCE($1, full_name), email = COALESCE($2, email) WHERE id = $3 RETURNING id, full_name, email, role, created_at',
            [fullName, email, req.user.id]
        );
        res.json(updatedUser.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});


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
                    [req.user.id, 'payment', 'Payment successful', `Your purchase for ${item.title} was successful.`]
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

module.exports = router;
