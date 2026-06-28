import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import { Award, Download, Printer } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import './Certificate.css';

export default function CertificateView() {
    const { code } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const [certData, setCertData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchCertificate = async () => {
            try {
                const res = await api.get(`/learn/certificate/${code}`);
                setCertData(res.data);
            } catch (err) {
                console.error('Error fetching cert:', err);
                toast.error("Certificate not found");
                navigate('/dashboard');
            } finally {
                setLoading(false);
            }
        };
        fetchCertificate();
    }, [code, navigate]);

    const handlePrint = () => {
        window.print();
    };

    if (loading) return <div className="text-center p-8">Loading certificate...</div>;
    if (!certData) return null;

    const dateStr = new Date(certData.issued_at).toLocaleDateString('en-US', {
        year: 'numeric', month: 'long', day: 'numeric'
    });

    // Mocking student name getting derived (since we didn't fetch the student's full name directly in `my-certificates`, let's pull it from localStorage/AuthContext if possible, but for simplicity let's read the authenticated user data from /api/auth/me)
    const storedUserStr = localStorage.getItem('token'); // actually we don't have user string
    // Let's just use a generic name or we fetch /auth/me

    return (
        <div className={`certificate-page-container ${certData.certificate_template || 'classic'}`}>
            <div className="certificate-actions no-print">
                <button onClick={() => navigate(-1)} className="btn btn-secondary mr-2">Go Back</button>
                <button onClick={handlePrint} className="btn btn-primary animate-pop">
                    <Printer size={18} className="mr-2 inline" /> Print / Save PDF
                </button>
            </div>

            <div className={`certificate-wrapper template-${certData.certificate_template || 'classic'}`} id="printable-certificate">
                <div className="certificate-border">
                    <div className="certificate-content">
                        {/* Transcript Table: Individual Quiz Scores + Aggregated Total */}
                        <div className="cert-transcript-container">
                            <table className="cert-transcript-table">
                                <thead>
                                    <tr>
                                        <th>Assessment</th>
                                        <th>Score</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {certData.individual_scores?.map((s, idx) => (
                                        <tr key={idx}>
                                            <td>{s.title}</td>
                                            <td>{s.quiz_score}/{s.quiz_total}</td>
                                        </tr>
                                    ))}
                                    <tr className="total-row">
                                        <td>Aggregated Percentage</td>
                                        <td>
                                            {(() => {
                                                if (certData.individual_scores && certData.individual_scores.length > 0) {
                                                    const qScore = certData.individual_scores.reduce((acc, s) => acc + (s.quiz_score || 0), 0);
                                                    const qTotal = certData.individual_scores.reduce((acc, s) => acc + (s.quiz_total || 0), 0);
                                                    return qTotal > 0 ? ((qScore / qTotal) * 100).toFixed(1) : "0.0";
                                                }
                                                return certData.quiz_total > 0 ? ((certData.quiz_score / certData.quiz_total) * 100).toFixed(1) : "0.0";
                                            })()}%
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div className="cert-header">
                            <Award size={64} className="cert-award-icon" color="currentColor" />
                            <h1 className="cert-domain">HEXORIA ACADEMY</h1>
                            <div className="cert-sub">CERTIFICATE OF COMPLETION</div>
                        </div>

                        <div className="cert-body">
                            <p className="cert-text-small">This is proudly presented to</p>
                            <h2 className="cert-student-name">{certData.student_name}</h2>

                            <p className="cert-text-small">for successfully completing the course</p>
                            <h3 className="cert-course-name">{certData.course_title}</h3>

                            <p className="cert-date text-muted">Issued on {dateStr}</p>
                        </div>

                        <div className="cert-footer">
                            <div className="cert-signature">
                                <div className="signature-line font-mono">{certData.instructor || 'Hexoria Admin'}</div>
                                <p className="cert-text-tiny">Course Instructor</p>
                            </div>

                            <div className="cert-seal">
                                <div className="seal-inner">
                                    <span>CERTIFIED</span>
                                </div>
                            </div>

                            <div className="cert-meta">
                                <p className="cert-text-tiny">Certificate ID: {certData.certificate_code}</p>
                                <p className="cert-text-tiny">Verify at: www.hexoria.com/verify</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
