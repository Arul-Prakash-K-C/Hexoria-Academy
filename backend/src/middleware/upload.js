const multer = require('multer');
const multerS3 = require('multer-s3');
const { s3Client } = require('../config/s3');
const dotenv = require('dotenv');

dotenv.config();

const upload = multer({
    storage: multerS3({
        s3: s3Client,
        bucket: process.env.S3_BUCKET_NAME || 'hexoria-bucket',
        contentType: multerS3.AUTO_CONTENT_TYPE,
        metadata: function (req, file, cb) {
            cb(null, { fieldName: file.fieldname });
        },
        key: function (req, file, cb) {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
            const filename = `${file.fieldname}-${uniqueSuffix}-${file.originalname}`;
            cb(null, filename);
        },
    }),
    limits: {
        fileSize: 3 * 1024 * 1024 * 1024, // 3 GB file size limit
    },
});

module.exports = upload;
