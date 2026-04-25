import { 
    getAllUsers, 
    getPendingUsers, 
    adminCreateUser, 
    approveUser, 
    rejectUser, 
    deleteUser,
    updateUserRole
} from '../auth.js';
import { EventBus } from '../event-bus.js';

function showAlert(msg, type = 'success') {
    const el = document.getElementById('formAlert');
    if (!el) return;
    el.className = `alert-box alert-${type}`;
    el.textContent = msg;
    el.style.display = 'block';
    setTimeout(() => { el.style.display = 'none'; }, 4000);
}

async function renderUsers() {
    try {
        const ui = window.adminUI;
        if (!ui) return;
        const currentUser = ui.user;

        const users = await getAllUsers();
        const tbody = document.getElementById('usersTableBody');
        if (!tbody) return;

        if (users.length === 0) {
            tbody.innerHTML = `<tr class="empty-row"><td colspan="5" style="text-align:center; padding:2rem; color:var(--text-secondary);">No users found.</td></tr>`;
            return;
        }

        tbody.innerHTML = users.map(u => {
            const statusClass = u.status === 'active' ? 'badge-active' : u.status === 'pending' ? 'badge-pending' : 'badge-rejected';
            const statusLabel = u.status === 'active' ? '✓ Active' : u.status === 'pending' ? '⏳ Pending' : '✗ Rejected';
            const roleClass   = `role-${u.role}`;
            const date        = u.created_at ? new Date(u.created_at).toLocaleDateString('en-GB') : 'N/A';
            const isSelf      = u.email === currentUser.email;

            return `<tr>
                <td>
                    <div style="display:flex; flex-direction:column;">
                        <strong style="color:#fff;">${u.name || u.email.split('@')[0]}</strong>
                        <span style="font-size:0.8rem; color:var(--text-secondary);">${u.email}</span>
                    </div>
                </td>
                <td><span class="role-badge ${roleClass}">${u.role}</span></td>
                <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
                <td style="color:var(--text-secondary); font-size:0.85rem;">${date}</td>
                <td>
                    <div class="action-group" style="display:flex; gap:0.5rem;">
                        ${u.status === 'pending' ? `
                            <button class="btn-approve" onclick="window.doApprove(${u.id})"><i data-lucide="check" style="width:12px;height:12px;"></i> Approve</button>
                            <button class="btn-reject"  onclick="window.doReject(${u.id})"><i data-lucide="x"     style="width:12px;height:12px;"></i> Reject</button>
                        ` : ''}
                        ${!isSelf ? `
                            <button class="action-btn" onclick="window.doEditRole(${u.id}, '${u.role}')" title="Edit Role" style="background: rgba(0,210,255,0.1); color: var(--accent-blue); padding: 0.35rem 0.6rem; border-radius: 6px; border: 1px solid rgba(0,210,255,0.2); cursor: pointer;">
                                <i data-lucide="edit-3" style="width:14px; height:14px;"></i>
                            </button>
                            <button class="action-btn delete" onclick="window.doDelete(${u.id})" title="Delete" style="background: rgba(255,71,87,0.1); color: #ff4757; padding: 0.35rem 0.6rem; border-radius: 6px; border: 1px solid rgba(255,71,87,0.2); cursor: pointer;">
                                <i data-lucide="trash-2" style="width:14px; height:14px;"></i>
                            </button>
                        ` : '<span style="color:var(--text-secondary); font-size:0.8rem; font-style:italic;">(You)</span>'}
                    </div>
                </td>
            </tr>`;
        }).join('');

        if (window.lucide) window.lucide.createIcons();
    } catch (error) {
        console.error("Failed to load users:", error);
    }
}

async function renderPending() {
    try {
        const pending = await getPendingUsers();
        const section = document.getElementById('pendingSection');
        const list    = document.getElementById('pendingList');
        const count   = document.getElementById('pendingCount');

        if (!section || !list || !count) return;

        if (pending.length === 0) {
            section.style.display = 'none';
            return;
        }

        section.style.display = 'block';
        count.textContent = `${pending.length} pending`;

        list.innerHTML = pending.map(u => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:1rem 0; border-bottom:1px solid var(--panel-border);">
                <div>
                    <strong style="color:#fff;">${u.email}</strong>
                    <span style="margin-left:0.75rem;" class="role-badge role-${u.role}">${u.role}</span>
                    <div style="font-size:0.8rem; color:var(--text-secondary); margin-top:0.3rem;">
                        <span class="pending-dot"></span> Account request pending approval
                    </div>
                </div>
                <div class="action-group" style="display:flex; gap:0.75rem;">
                    <button class="btn-approve" onclick="window.doApprove(${u.id})"><i data-lucide="check" style="width:14px;height:14px;"></i> Approve</button>
                    <button class="btn-reject"  onclick="window.doReject(${u.id})"><i data-lucide="x"     style="width:14px;height:14px;"></i> Reject</button>
                </div>
            </div>`).join('');

        if (window.lucide) window.lucide.createIcons();
    } catch (error) {
        console.error("Failed to load pending users:", error);
    }
}

export async function renderAll() {
    await Promise.all([renderUsers(), renderPending()]);
}

export async function render() {
    const ui = window.adminUI;
    if (ui) ui.setPageTitle('User Management');

    if (ui && ui.user.role !== 'admin') {
        window.spaNavigate('dashboard.html');
        return;
    }

    window.doApprove = async (id) => {
        if (await approveUser(id)) {
            showAlert(`User account has been approved.`, 'success');
            await renderAll();
        }
    };

    window.doReject = async (id) => {
        if (confirm(`Are you sure you want to reject this application?`)) {
            if (await rejectUser(id)) {
                showAlert(`Account request has been rejected.`, 'error');
                await renderAll();
            }
        }
    };

    window.doDelete = async (id) => {
        if (confirm(`Permanently delete this user? This cannot be undone.`)) {
            if (await deleteUser(id)) {
                showAlert(`User has been removed from the system.`, 'error');
                await renderAll();
            }
        }
    };

    window.doEditRole = async (id, currentRole) => {
        const newRole = prompt(`Enter new role for user (admin, editor, viewer):`, currentRole);
        if (newRole && ['admin', 'editor', 'viewer'].includes(newRole.toLowerCase().trim())) {
            const cleanedRole = newRole.toLowerCase().trim();
            if (await updateUserRole(id, cleanedRole)) {
                showAlert(`User role successfully updated to ${cleanedRole}.`, 'success');
                await renderAll();
            } else {
                showAlert(`Failed to update user role.`, 'error');
            }
        } else if (newRole) {
            showAlert(`Invalid role. Please enter 'admin', 'editor', or 'viewer'.`, 'error');
        }
    };

    const createUserBtn = document.getElementById('createUserBtn');
    if (createUserBtn) {
        // Prevent duplicate listener in SPA mode by replacing element
        const newBtn = createUserBtn.cloneNode(true);
        createUserBtn.parentNode.replaceChild(newBtn, createUserBtn);
        
        newBtn.addEventListener('click', async () => {
            const email    = document.getElementById('newEmail').value.trim();
            const password = document.getElementById('newPassword').value;
            const role     = document.getElementById('newRole').value;

            if (!email || !password) {
                showAlert('Please fill in both email and password.', 'error');
                return;
            }

            const result = await adminCreateUser(email, password, role);
            if (result.success) {
                showAlert(`User ${email} account request created.`, 'success');
                document.getElementById('newEmail').value = '';
                document.getElementById('newPassword').value = '';
                await renderAll();
            } else if (result.reason === 'exists') {
                showAlert('A user with this email already exists.', 'error');
            }
        });
    }

    await renderAll();

    EventBus.on('dataUpdated', async () => {
        if (!document.getElementById('usersTableBody')) return;
        await renderAll();
    });
}
