const express = require('express');
const cors = require('cors');
const { spawn } = require('child_process');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

app.get('/stream-tests', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    
    console.log("Starting Playwright tests with custom reporter...");
    
    const child = spawn('npx.cmd', ['playwright', 'test', '--reporter=./custom-reporter.js'], {
        cwd: __dirname,
        shell: true
    });
    
    let buffer = '';
    
    const processData = (data) => {
        buffer += data.toString();
        let lines = buffer.split('\n');
        buffer = lines.pop(); // Keep the last incomplete line in the buffer
        
        for (let line of lines) {
            if (line.includes('$$RESULT$$')) {
                const jsonStr = line.substring(line.indexOf('$$RESULT$$') + 10);
                try {
                    const result = JSON.parse(jsonStr);
                    res.write(`data: ${JSON.stringify({ type: 'result', data: result })}\n\n`);
                } catch (e) {
                    console.error("Error parsing result JSON:", e);
                }
            } else if (line.includes('$$END$$')) {
                const jsonStr = line.substring(line.indexOf('$$END$$') + 7);
                try {
                    const result = JSON.parse(jsonStr);
                    res.write(`data: ${JSON.stringify({ type: 'end', data: result })}\n\n`);
                } catch (e) {
                    console.error("Error parsing end JSON:", e);
                }
            }
        }
    };
    
    child.stdout.on('data', processData);
    child.stderr.on('data', (data) => {
        console.error(data.toString());
    });
    
    child.on('close', (code) => {
        console.log("Playwright tests finished with code " + code);
        res.write(`data: ${JSON.stringify({ type: 'done', code: code })}\n\n`);
        res.end();
    });
    
    req.on('close', () => {
        console.log("Client disconnected, killing tests");
        child.kill();
    });
});

const PORT = 4000;
app.listen(PORT, () => {
    console.log("Testing Dashboard Server running at http://localhost:" + PORT);
});
