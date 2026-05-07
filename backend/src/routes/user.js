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

module.exports = router;
