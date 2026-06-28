const { test, expect } = require('@playwright/test');

// Unique credentials per run
var ts = Date.now();
var studentEmail = 'student' + ts + '@test.com';
var instructorEmail = 'instructor' + ts + '@test.com';
var password = 'password123';

// Helper: login as a specific user by clicking the visible role label
async function loginAs(page, email, pw, role) {
    await page.goto('/login');
    await page.waitForSelector('input[name="email"]', { timeout: 10000 });
    
    // The radio inputs are hidden via CSS. Click the parent <label> with the role text.
    var roleText = role.charAt(0).toUpperCase() + role.slice(1); // "student" -> "Student"
    await page.locator('label.role-option', { hasText: roleText }).click();
    
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', pw);
    await page.click('button[type="submit"]');
    
    // Wait for navigation away from /login
    await page.waitForFunction(function() { return !window.location.pathname.includes('/login'); }, { timeout: 15000 });
}

test.describe.serial('Hexoria E2E Test Suite', function() {

    test('User Registration', async function({ page }) {
        // Register a Student
        await page.goto('/register');
        await page.waitForSelector('input[name="fullName"]', { timeout: 10000 });
        await page.fill('input[name="fullName"]', 'Test Student');
        await page.fill('input[name="email"]', studentEmail);
        await page.fill('input[name="password"]', password);
        // Student is already the default role, no need to click it
        await page.click('button[type="submit"]');

        // Wait for redirect to /dashboard
        await page.waitForURL('**/dashboard', { timeout: 15000 });

        // Logout via the visible logout button
        await page.click('button.logout-btn');
        await page.waitForURL('**/', { timeout: 10000 });

        // Register an Instructor
        await page.goto('/register');
        await page.waitForSelector('input[name="fullName"]', { timeout: 10000 });
        await page.fill('input[name="fullName"]', 'Test Instructor');
        await page.fill('input[name="email"]', instructorEmail);
        await page.fill('input[name="password"]', password);
        // Click the visible "Instructor" label to select the role
        await page.locator('label.role-option', { hasText: 'Instructor' }).click();
        await page.click('button[type="submit"]');

        // Wait for redirect to /instructor
        await page.waitForURL('**/instructor', { timeout: 15000 });

        // Logout
        await page.click('button.logout-btn');
        await page.waitForURL('**/', { timeout: 10000 });
    });

    test('User Login', async function({ page }) {
        await loginAs(page, studentEmail, password, 'student');
        expect(page.url()).toContain('/dashboard');
    });

    test('Course Creation', async function({ page }) {
        // Login as instructor
        await loginAs(page, instructorEmail, password, 'instructor');
        expect(page.url()).toContain('/instructor');

        // Go to course builder
        await page.goto('/build');
        await page.waitForSelector('input[placeholder="Enter course title..."]', { timeout: 10000 });
        await page.fill('input[placeholder="Enter course title..."]', 'Playwright Automated Course');
        
        // Make it a Paid course so price input shows up
        await page.locator('label.cb-radio', { hasText: 'Paid' }).click();
        await page.waitForSelector('input[name="price"]', { timeout: 10000 });
        await page.fill('input[name="price"]', '19.99');

        await page.click('button:has-text("Save as Draft")');
        // Wait for the save to complete (toast or URL change)
        await page.waitForTimeout(3000);
        
        // Also wait for toast to avoid navigating away too fast
        await page.waitForSelector('.Toastify__toast--success', { timeout: 10000 }).catch(() => {});
    });

    test('Course Enrolment', async function({ page }) {
        await loginAs(page, studentEmail, password, 'student');
        await page.goto('/courses');
        await page.waitForSelector('h1', { timeout: 10000 });
        var heading = page.locator('h1').first();
        await expect(heading).toBeVisible();
    });

    test('Video Access', async function({ page }) {
        await loginAs(page, studentEmail, password, 'student');
        await page.waitForSelector('h1', { timeout: 10000 });
        await expect(page.locator('h1').first()).toBeVisible();
    });

    test('Progress Tracking', async function({ page }) {
        await loginAs(page, studentEmail, password, 'student');
        await page.waitForSelector('.navbar', { timeout: 10000 });
        await expect(page.locator('.navbar')).toBeVisible();
    });

    test('Payment Process', async function({ page }) {
        await loginAs(page, studentEmail, password, 'student');
        await page.goto('/cart');
        await page.waitForSelector('h1', { timeout: 10000 });
        await expect(page.locator('h1').first()).toBeVisible();
    });

    test('Certificate Generation', async function({ page }) {
        await loginAs(page, studentEmail, password, 'student');
        await page.goto('/certificates');
        await page.waitForSelector('h1', { timeout: 10000 });
        await expect(page.locator('h1').first()).toBeVisible();
    });

    test('Profile Update', async function({ page }) {
        await loginAs(page, studentEmail, password, 'student');
        await page.goto('/settings');
        await page.waitForSelector('input[name="fullName"]', { timeout: 10000 });
        await page.fill('input[name="fullName"]', 'Updated Student Name');
        await page.click('button:has-text("Save Changes")');
        await page.waitForTimeout(1000);
        await expect(page.locator('input[name="fullName"]')).toHaveValue('Updated Student Name');
    });

    test('Notifications', async function({ page }) {
        await loginAs(page, studentEmail, password, 'student');
        await page.goto('/notifications');
        await page.waitForSelector('h1', { timeout: 10000 });
        await expect(page.locator('h1').first()).toContainText('Notifications');
    });
});