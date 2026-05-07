const { generateSignedUrl } = require('./src/config/s3');

async function test() {
    const url = "https://hexa-773079261742-us-east-1-an.s3.us-east-1.amazonaws.com/file-1778068567511-787245474-vidssave.com+Jana+Nayagan+-+Raavana+Mavandaa+Lyrical+_+Thalapathy+Vijay+_+Pooja+Hegde+_+H+Vinoth+_+Anirudh+_+KVN+480P.mp4";
    try {
        const signed = await generateSignedUrl(url);
        console.log(`Original: ${url}`);
        console.log(`Signed:   ${signed}\n`);
    } catch (err) {
        console.error(`Failed:`, err.message);
    }
}

test();
