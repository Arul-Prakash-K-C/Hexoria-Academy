const { test, expect } = require('@playwright/test');

const baseURL = 'http://localhost:5000';
var ts = Date.now();
var userEmail = 'api_user_' + ts + '@test.com';
var password = 'password123';
var token = '';

test.describe.serial('Hexoria API Test Suite', function() {

    test('API: Register User', async ({ request }) => {
        const response = await request.post(`${baseURL}/api/auth/register`, {
            data: {
                fullName: 'API Test User',
                email: userEmail,
                password: password,
                role: 'student'
            }
        });
        
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body).toHaveProperty('token');
        expect(body.user).toHaveProperty('email', userEmail);
        
        token = body.token;
    });

    test('API: Login User', async ({ request }) => {
        const response = await request.post(`${baseURL}/api/auth/login`, {
            data: {
                email: userEmail,
                password: password,
                role: 'student'
            }
        });
        
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body).toHaveProperty('token');
        expect(body.user).toHaveProperty('email', userEmail);
    });

    test('API: Fetch Courses', async ({ request }) => {
        const response = await request.get(`${baseURL}/api/courses`);
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(Array.isArray(body)).toBeTruthy();
    });

    test('API: Fetch User Profile', async ({ request }) => {
        const response = await request.get(`${baseURL}/api/auth/me`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body).toHaveProperty('email', userEmail);
        expect(body).toHaveProperty('role', 'student');
    });

});
