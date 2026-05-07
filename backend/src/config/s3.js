const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const dotenv = require('dotenv');

dotenv.config();

const s3Client = new S3Client({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

const generateSignedUrl = async (key) => {
    if (!key) return null;
    
    // If it's already a full URL but not an S3 one (e.g. youtube), return as is
    if (key.startsWith('http') && !key.includes('amazonaws.com')) return key;
    
    // Extract key if it's a full S3 URL
    let s3Key = key;
    if (key.startsWith('http')) {
        try {
            const url = new URL(key);
            const bucketName = process.env.S3_BUCKET_NAME;
            let path = decodeURIComponent(url.pathname.substring(1));
            
            // If it's a path-style URL (s3.amazonaws.com/bucket/key), remove the bucket name
            if (path.startsWith(bucketName + '/')) {
                s3Key = path.substring(bucketName.length + 1).replace(/\+/g, ' ');
            } else {
                s3Key = path.replace(/\+/g, ' ');
            }
        } catch (err) {
            console.error('Error parsing S3 URL:', err);
            const urlParts = key.split('?')[0].split('/');
            s3Key = urlParts[urlParts.length - 1];
        }
    }

    console.log(`Signing S3 Key: "${s3Key}" in Bucket: "${process.env.S3_BUCKET_NAME}"`);

    const command = new GetObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: s3Key,
    });

    try {
        // Sign for 3600 seconds (1 hour)
        return await getSignedUrl(s3Client, command, { expiresIn: 3600 });
    } catch (err) {
        console.error('Error signing URL:', err);
        return key; // Fallback to raw URL
    }
};

module.exports = { s3Client, generateSignedUrl };
