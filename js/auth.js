import { api } from './api.js';
import { EventBus } from './event-bus.js';

export async function login(email, password) {
    const data = await api.post('/auth/login', { email, password });
    if (data.success) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        return { success: true };
    }
    return { success: false, reason: 'invalid' };
}

export function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

export function getCurrentUser() {
    const user = localStorage.getItem('currentUser');
    return user ? JSON.parse(user) : null;
}

export function isAuthenticated() {
    return !!localStorage.getItem('token');
}

export function requireAuth() {
    if (!isAuthenticated()) {
        window.location.href = 'login.html';
    }
}

export async function changePassword(email, oldPassword, newPassword) {
    const data = await api.post('/auth/change-password', { email, oldPassword, newPassword });
    return data.success;
}

// ── USER MANAGEMENT ──────────────────────────────────────────────────────────

let cachedUsers = null;

export function invalidateUserCache() {
    cachedUsers = null;
    EventBus.emit('dataUpdated', { source: 'users' });
}

export async function getAllUsers(forceRefresh = true) {
    if (cachedUsers && !forceRefresh) return cachedUsers;
    const users = await api.get('/users');
    cachedUsers = users;
    return users;
}

export async function getPendingUsers() {
    const users = await api.get('/users');
    return users.filter(u => u.status === 'pending');
}

export async function adminCreateUser(email, password, role) {
    try {
        await api.post('/users/requests', { email, password, role, name: email.split('@')[0] });
        invalidateUserCache();
        return { success: true };
    } catch (e) {
        return { success: false, reason: e.message };
    }
}

export async function requestAccount(email, password, role) {
    try {
        await api.post('/users/requests', { email, password, role });
        return { success: true };
    } catch (e) {
        return { success: false, reason: e.message };
    }
}

export async function approveUser(userId) {
    await api.patch(`/users/${userId}/status`, { status: 'active' });
    invalidateUserCache();
    return true;
}

export async function rejectUser(userId) {
    await api.patch(`/users/${userId}/status`, { status: 'rejected' });
    invalidateUserCache();
    return true;
}

export async function deleteUser(userId) {
    await api.delete(`/users/${userId}`);
    invalidateUserCache();
    return true;
}

export async function updateUserRole(userId, newRole) {
    await api.patch(`/users/${userId}/role`, { role: newRole });
    invalidateUserCache();
    return true;
}

export async function switchUser(email) {
    const data = await api.post('/auth/switch-session', { email });
    if (data.success) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        return true;
    }
    return false;
}
