const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../../frontend/src/pages/Notifications.jsx');
let content = fs.readFileSync(filePath, 'utf8');

const newContent = `import React, { useState, useEffect } from 'react';
import { Bell, Check, Circle, AlertCircle, ShoppingBag } from 'lucide-react';
import api from '../api';
import './Notifications.css';

export default function Notifications() {
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchNotifs = async () => {
            try {
                const res = await api.get('/user/notifications');
                setNotifications(res.data);
            } catch (err) {
                console.error("Error fetching notifications", err);
            } finally {
                setLoading(false);
            }
        };
        fetchNotifs();
    }, []);

    const unreadCount = notifications.filter(n => !n.is_read).length;

    const markAsRead = async (id) => {
        try {
            await api.put(\`/user/notifications/\${id}/read\`);
            setNotifications(notifications.map(notif =>
                notif.id === id ? { ...notif, is_read: true } : notif
            ));
        } catch (err) {
            console.error("Error marking as read", err);
        }
    };

    const markAllAsRead = async () => {
        try {
            await api.put('/user/notifications/read-all');
            setNotifications(notifications.map(notif => ({ ...notif, is_read: true })));
        } catch (err) {
            console.error("Error marking all as read", err);
        }
    };

    const getIcon = (type) => {
        if (type === 'payment') return ShoppingBag;
        if (type === 'course') return Check;
        return AlertCircle;
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    if (loading) {
        return <div className="container py-20 text-center"><div className="animate-spin h-8 w-8 border-b-2 border-primary mx-auto"></div></div>;
    }

    return (
        <div className="notifications-page container animate-fade-up">
            <div className="notif-header card mb-4">
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="notif-icon-wrapper relative">
                            <Bell size={28} className="text-primary" />
                            {unreadCount > 0 && (
                                <span className="notif-badge">{unreadCount}</span>
                            )}
                        </div>
                        <div>
                            <h1 className="page-title text-2xl m-0">Notifications</h1>
                            <p className="text-muted text-sm mt-1">You have {unreadCount} unread messages.</p>
                        </div>
                    </div>
                    <button className="btn-secondary btn-sm" onClick={markAllAsRead}>Mark all read</button>
                </div>
            </div>

            <div className="notif-list">
                {notifications.length === 0 ? (
                    <div className="p-10 text-center text-muted">No notifications found.</div>
                ) : notifications.map((notif, idx) => {
                    const Icon = getIcon(notif.type);
                    return (
                        <div
                            key={notif.id}
                            className={\`notif-card card transition-fade mb-3 \${!notif.is_read ? 'unread new-slide-down' : 'read'}\`}
                            style={{ animationDelay: \`\${Math.min(idx * 50, 500)}ms\` }}
                        >
                            <div className="flex gap-4 p-2 items-start justify-between w-full">
                                <div className="flex gap-4">
                                    <div className={\`notif-type-icon \${notif.is_read ? 'bg-light' : 'bg-primary-light'}\`}>
                                        <Icon size={20} className={notif.is_read ? 'text-muted' : 'text-primary'} />
                                    </div>
                                    <div>
                                        <h3 className="notif-title m-0">{notif.title}</h3>
                                        <p className="notif-message text-muted mt-1">{notif.message}</p>
                                        <span className="notif-time text-xs text-gray mt-2 inline-block">{formatDate(notif.created_at)}</span>
                                    </div>
                                </div>

                                {!notif.is_read && (
                                    <button
                                        className="mark-read-btn"
                                        onClick={() => markAsRead(notif.id)}
                                        title="Mark as read"
                                    >
                                        <Circle size={14} className="text-primary" fill="currentColor" />
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
`;

fs.writeFileSync(filePath, newContent);
console.log("Replaced Notifications.jsx");
