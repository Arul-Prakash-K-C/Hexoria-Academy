import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../api';

export const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const checkUser = async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            setLoading(false);
            return;
        }

        try {
            const res = await api.get('/auth/me');
            setUser({ ...res.data, token });
        } catch (err) {
            console.error('Check user error:', err);
            localStorage.removeItem('token');
            setUser(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        checkUser();
    }, []);

    const loginServer = async (email, password, role) => {
        try {
            const res = await api.post('/auth/login', { email, password, role });
            localStorage.setItem('token', res.data.token);
            setUser({ ...res.data.user, token: res.data.token });
            return { success: true };
        } catch (err) {
            if (err.response && err.response.data && err.response.data.message) {
                return { success: false, message: err.response.data.message };
            }
            return { success: false, message: 'Login failed' };
        }
    };

    const registerServer = async (fullName, email, password, role) => {
        try {
            const res = await api.post('/auth/register', { fullName, email, password, role });
            localStorage.setItem('token', res.data.token);
            setUser({ ...res.data.user, token: res.data.token });
            return { success: true };
        } catch (err) {
            if (err.response && err.response.data && err.response.data.message) {
                return { success: false, message: err.response.data.message };
            }
            return { success: false, message: 'Registration failed' };
        }
    };

    const logoutServer = () => {
        localStorage.removeItem('token');
        setUser(null);
    };

    const logout = () => logoutServer();

    return (
        <AuthContext.Provider value={{ user, loading, loginServer, registerServer, logoutServer, logout }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};
