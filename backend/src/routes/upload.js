const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { generateSignedUrl } = require('../config/s3');

// POST /api/upload
// Route to upload a single file. Field name must be "file"
router.post('/', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }

        // req.file.location is populated by multer-s3 and contains the public URL (permanent)
        const permanentUrl = req.file.location;
        // Generate a signed URL for immediate preview (temporary)
        const signedUrl = await generateSignedUrl(req.file.key);

        res.status(200).json({
            success: true,
            message: 'File uploaded successfully',
            fileUrl: permanentUrl, // For saving to DB
            previewUrl: signedUrl, // For immediate UI display
            key: req.file.key
        });
    } catch (error) {
        console.error('Upload Error:', error);
        res.status(500).json({ success: false, message: 'Internal server error during file upload', error: error.message });
    }
});

module.exports = router;
