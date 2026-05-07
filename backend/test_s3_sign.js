const { generateSignedUrl } = require('./src/config/s3');

async function test() {
    const testUrls = [
        'https://hexa-773079261742-us-east-1-an.s3.us-east-1.amazonaws.com/test-video.mp4',
        'https://s3.us-east-1.amazonaws.com/hexa-773079261742-us-east-1-an/test-video.mp4',
        'lesson-video-1715012345.mp4'
    ];

    for (const url of testUrls) {
        try {
            const signed = await generateSignedUrl(url);
            console.log(`Original: ${url}`);
            console.log(`Signed:   ${signed}\n`);
        } catch (err) {
            console.error(`Failed for ${url}:`, err.message);
        }
    }
}

test();
