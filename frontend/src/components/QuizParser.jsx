import React, { useState, useEffect } from 'react';
import { 
    Upload, FileText, CheckCircle, AlertCircle, X, 
    Zap, Trash2, Download, Copy, RefreshCw 
} from 'lucide-react';
import './QuizParser.css';

export default function QuizParser({ onQuestionsParsed, onClose }) {
    const [textInput, setTextInput] = useState('');
    const [preview, setPreview] = useState([]);
    const [isParsing, setIsParsing] = useState(false);

    // Unified Parser Logic
    const parseContent = (text) => {
        if (!text.trim()) return [];
        
        // 1. Try JSON Parsing first
        if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
            try {
                const data = JSON.parse(text);
                const questions = Array.isArray(data) ? data : (data.questions || []);
                return questions.map((q, i) => {
                    // Extract question text
                    const qText = q.question_text || q.question || q.text || "Untitled Question";
                    
                    // Extract options/choices
                    let opts = [];
                    let optionsAsObj = null;

                    if (Array.isArray(q.options)) {
                        opts = q.options;
                    } else if (q.options && typeof q.options === 'object') {
                        // Handle object format: { a: "Choice 1", b: "Choice 2" }
                        optionsAsObj = q.options;
                        opts = Object.values(q.options);
                    } else if (Array.isArray(q.choices)) {
                        opts = q.choices;
                    } else if (Array.isArray(q.answers) && typeof q.answers[0] === 'string') {
                        opts = q.answers;
                    } else if (Array.isArray(q.answers) && typeof q.answers[0] === 'object') {
                        opts = q.answers.map(a => a.text || a.answer || "");
                    }

                    // Extract and normalize answer
                    let ans = q.correct_answer || q.answer || q.correct || "";
                    
                    // If answer is a key in the options object (e.g., "a", "b")
                    if (optionsAsObj && optionsAsObj[ans]) {
                        ans = optionsAsObj[ans];
                    }
                    
                    // If answer is a numeric index
                    if (typeof ans === 'number' && opts[ans]) {
                        ans = opts[ans];
                    }

                    // Map types to project standards
                    let type = q.type || (opts.length > 0 ? 'mc' : 'short');
                    if (type === 'mcq') type = 'mc';
                    if (type === 'true_false') type = 'tf';
                    if (type === 'fill_blank') type = 'fill';

                    return {
                        id: Date.now() + i,
                        question_text: qText,
                        options: opts,
                        correct_answer: String(ans).trim(),
                        type: type
                    };
                });
            } catch (err) {
                // If JSON fails, fall back to text parsing
                console.log("Not valid JSON, trying text parsing...");
            }
        }

        // 2. Regex-based Text Parsing
        // Split by double newline to identify separate question blocks
        const blocks = text.split(/\n\s*\n/).filter(b => b.trim().length > 0);
        
        return blocks.map((block, index) => {
            const lines = block.split('\n').map(l => l.trim()).filter(l => l.length > 0);
            
            let questionText = '';
            const options = [];
            let correctAnswer = '';

            lines.forEach(line => {
                // Match Question: starts with number 1. 1) or just text if first line
                if (/^(\d+[\.\)]|question\s*\d*:?)/i.test(line)) {
                    questionText = line.replace(/^(\d+[\.\)]|question\s*\d*:?)\s*/i, "");
                } else if (!questionText && options.length === 0) {
                    questionText = line; // Assume first line is question if no number
                } 
                // Match Options: a) b. 1. 1)
                else if (/^([a-d]|[1-4])[\.\)]/i.test(line)) {
                    const optionContent = line.replace(/^([a-d]|[1-4])[\.\)]\s*/i, "");
                    options.push(optionContent);
                } 
                // Match Answer: Answer: a, Correct: Paris, etc.
                else if (/^(answer|correct|ans)\s*:?/i.test(line)) {
                    correctAnswer = line.replace(/^(answer|correct|ans)\s*:?\s*/i, "").trim();
                } else if (questionText && !correctAnswer) {
                    // If it doesn't match above, it might be another option or part of question
                    if (options.length < 4) options.push(line);
                }
            });

            return {
                id: Date.now() + index,
                question_text: questionText || "Untitied Question",
                options: options.length > 0 ? options : ["Option 1", "Option 2"],
                correct_answer: correctAnswer
            };
        });
    };

    // Auto-parse with small debounce
    useEffect(() => {
        const timer = setTimeout(() => {
            if (textInput.trim()) {
                setIsParsing(true);
                try {
                    const parsed = parseContent(textInput);
                    setPreview(parsed);
                } catch (err) {
                    console.error("Parsing error:", err);
                    setPreview([]);
                } finally {
                    setIsParsing(false);
                }
            } else {
                setPreview([]);
            }
        }, 500);
        return () => clearTimeout(timer);
    }, [textInput]);

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            setTextInput(event.target.result);
        };
        reader.readAsText(file);
    };

    const removeQuestion = (id) => {
        setPreview(prev => prev.filter(q => q.id !== id));
    };

    const handleImport = () => {
        if (preview.length > 0) {
            onQuestionsParsed(preview);
        }
    };

    return (
        <div className="qp-overlay" onClick={onClose}>
            <div className="qp-window" onClick={(e) => e.stopPropagation()}>
                <header className="qp-header">
                    <div className="qp-title-group">
                        <div className="qp-icon-box">
                            <Zap size={20} fill="white" />
                        </div>
                        <div>
                            <h2 className="qp-title">Bulk Quiz Parser</h2>
                            <p className="qp-subtitle">Paste text or upload documents to instantly generate quiz questions</p>
                        </div>
                    </div>
                    <button className="qp-close-btn" onClick={onClose}>
                        <X size={18} />
                    </button>
                </header>

                <main className="qp-body">
                    {/* Input Panel */}
                    <section className="qp-input-panel">
                        <div className="qp-editor-container" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                            <label className="qp-label">Input Source</label>
                            <div className="qp-textarea-wrapper">
                                <textarea 
                                    className="qp-textarea"
                                    placeholder="1. Your first question goes here?&#10;a) First option&#10;b) Second option&#10;Answer: a&#10;&#10;2. Another question... "
                                    value={textInput}
                                    onChange={(e) => setTextInput(e.target.value)}
                                />
                                {isParsing && (
                                    <div style={{ position: 'absolute', bottom: '1rem', right: '1rem', color: '#4361ee' }}>
                                        <RefreshCw size={16} className="animate-spin" />
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="qp-actions-row">
                            <label className="qp-upload-btn" htmlFor="file-input">
                                <Upload size={18} />
                                <span>Upload TXT / JSON</span>
                                <input 
                                    id="file-input"
                                    type="file" 
                                    accept=".txt,.json"
                                    hidden
                                    onChange={handleFileUpload}
                                />
                            </label>
                            <button className="qp-primary-btn" onClick={() => setTextInput('')}>
                                <Trash2 size={18} />
                                <span>Clear</span>
                            </button>
                        </div>
                    </section>

                    {/* Preview Panel */}
                    <section className="qp-preview-panel">
                        <div className="qp-preview-header">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <span className="qp-preview-title">Live Preview</span>
                                <span className="qp-count-badge">{preview.length} Questions</span>
                            </div>
                            {preview.length > 0 && (
                                <button className="qp-import-btn" onClick={handleImport}>
                                    <CheckCircle size={16} />
                                    <span>Import into Quiz</span>
                                </button>
                            )}
                        </div>

                        <div className="qp-card-list">
                            {preview.length === 0 ? (
                                <div className="qp-empty-state">
                                    <div className="qp-empty-icon">
                                        <FileText size={32} />
                                    </div>
                                    <h3 style={{ margin: '0 0 0.5rem 0', color: '#475569' }}>Ready to Parse</h3>
                                    <p style={{ margin: 0, fontSize: '0.875rem' }}>
                                        Type in the editor or upload a file to see <br/> 
                                        the magic happen here.
                                    </p>
                                </div>
                            ) : (
                                preview.map((q, idx) => (
                                    <div key={q.id} className="qp-card">
                                        <span className="qp-card-num">#0{idx + 1}</span>
                                        <p className="qp-card-question">{q.question_text}</p>
                                        <div className="qp-card-options">
                                            {Array.isArray(q.options) && q.options.map((opt, oidx) => {
                                                const letter = String.fromCharCode(97 + oidx);
                                                const isCorrect = String(q.correct_answer || "").toLowerCase() === letter || String(q.correct_answer || "") === String(opt);
                                                return (
                                                    <div key={oidx} className={`qp-option ${isCorrect ? 'correct' : ''}`}>
                                                        <span className="qp-opt-letter">{letter.toUpperCase()}</span>
                                                        <span>{opt}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <button 
                                            className="qp-card-remove" 
                                            onClick={() => removeQuestion(q.id)}
                                            style={{
                                                position: 'absolute',
                                                bottom: '1rem',
                                                right: '1rem',
                                                background: 'none',
                                                border: 'none',
                                                color: '#cbd5e1',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>
                </main>

                <footer className="qp-footer">
                    <div className="qp-format-hint">
                        Format: [Number]. [Question] \n [a)] [Option] \n Answer: [a/text]
                    </div>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button className="qp-secondary-btn" onClick={onClose}>
                            Cancel
                        </button>
                    </div>
                </footer>
            </div>
        </div>
    );
}
