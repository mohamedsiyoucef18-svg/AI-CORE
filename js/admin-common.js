import { requireAuth, getCurrentUser, logout, getAllUsers, switchUser, changePassword } from './auth.js';
import { fileToBase64, invalidateCache } from './data.js';
import { EventBus } from './event-bus.js';
import { api } from './api.js';
import { initSPA, loadPageLogic } from './spa.js';

export async function bootstrapAdmin(pageName) {
    const user = getCurrentUser();
    if (!user) {
        window.location.href = 'login.html';
        return;
    }
    if (!window.adminUI) {
        window.adminUI = new AdminUI(pageName);
        initSPA();
    } else {
        window.adminUI.activePage = pageName;
        window.adminUI.updateActiveLink();
    }
    await loadPageLogic(pageName);
}

export class AdminUI {
    constructor(activePage = 'dashboard') {
        requireAuth();
        this.user = getCurrentUser();
        this.activePage = activePage;
        this.init();
    }

    init() {
        window.doSwitchAdminUser = async (email) => {
            if (email === this.user.email) return;
            const success = await switchUser(email);
            if (success) {
                window.location.reload();
            }
        };

        this.renderSidebar();
        this.renderTopbar();
        this.renderSettingsModal();
        this.renderProductModal();
        this.setupEventListeners();
        this.applyRBAC();
        this.enforceRoleAccess();
        
        window.addEventListener('storage', (e) => {
            if (e.key === 'currentUser' || e.key === 'token') {
                window.location.reload();
            }
        });

        if (window.lucide) {
            window.lucide.createIcons();
        }
    }

    enforceRoleAccess() {
        if (this.user.role !== 'admin') {
            document.querySelectorAll('.admin-only').forEach(el => el.remove());
            
            if (this.activePage === 'dashboard' || this.activePage === 'users') {
                window.location.href = '/admin/products.html';
            }
        }
    }

    updateActiveLink() {
        document.querySelectorAll('.nav-menu .nav-item').forEach(el => {
            el.classList.remove('active');
            if (el.getAttribute('href') === `${this.activePage}.html`) {
                el.classList.add('active');
            }
        });
    }

    renderSidebar() {
        const sidebar = document.getElementById('sidebar-container');
        if (!sidebar) return;

        const isAdmin = this.user.role === 'admin';
        
        sidebar.innerHTML = `
            <aside class="admin-sidebar shadow-lg">
                <div class="sidebar-header">
                    <a href="../index.html" class="nav-brand">
                        <i data-lucide="cpu"></i> AI-CORE <span style="font-size: 0.7rem; color: var(--text-secondary); margin-left: auto;">Admin</span>
                    </a>
                </div>
                <nav class="nav-menu">
                    <a href="dashboard.html" class="nav-item ${this.activePage === 'dashboard' ? 'active' : ''}">
                        <i data-lucide="layout-dashboard"></i> Dashboard
                    </a>
                    <a href="products.html" class="nav-item ${this.activePage === 'products' ? 'active' : ''}">
                        <i data-lucide="monitor"></i> Products
                    </a>
                    ${this.user.role !== 'viewer' ? `
                        <a href="#" id="sideNavAddProduct" class="nav-item">
                            <i data-lucide="plus-circle"></i> Add Product
                        </a>
                    ` : ''}
                    <a href="orders.html" class="nav-item ${this.activePage === 'orders' ? 'active' : ''}">
                        <i data-lucide="shopping-bag"></i> Orders
                    </a>
                    ${isAdmin ? `
                        <a href="users.html" class="nav-item ${this.activePage === 'users' ? 'active' : ''}">
                            <i data-lucide="users"></i> Users
                        </a>
                    ` : ''}
                    <a href="#" id="sideNavSettings" class="nav-item" style="margin-top: 2rem;">
                        <i data-lucide="settings"></i> Settings
                    </a>
                </nav>
            </aside>
        `;
    }

    renderTopbar() {
        const topbar = document.getElementById('topbar-container');
        if (!topbar) return;

        const name = this.user.name || this.user.email.split('@')[0];
        const avatarChar = name.charAt(0).toUpperCase();

        topbar.innerHTML = `
            <header class="admin-topbar">
                <div>
                    <h3 style="color: #fff; font-size: 1.1rem;" id="page-title-display">Dashboard Overview</h3>
                </div>
                <div class="topbar-right">
                    <button class="action-btn"><i data-lucide="bell"></i></button>
                    <div class="profile-dropdown" id="profileDropdown">
                        <div class="avatar">${avatarChar}</div>
                        <span style="color: var(--text-secondary); font-size: 0.9rem;">${name}</span>
                        <i data-lucide="chevron-down" style="width: 16px;"></i>
                        
                        <div class="profile-menu" id="profileMenu">
                            <div class="profile-menu-header">
                                <div class="user-identity">
                                    <span class="user-identity-name">${name}</span>
                                    <span class="user-identity-email">${this.user.email}</span>
                                </div>
                            </div>

                            ${this.user.role === 'admin' ? `
                                <div id="switchUserPanel" class="switch-session-panel">
                                    <div class="switch-panel-label">Switch Session</div>
                                    <div id="switchUserList" class="switch-user-list">
                                    </div>
                                </div>
                            ` : ''}

                            <div class="profile-menu-footer">
                                <a href="#" class="profile-menu-item" id="btnProfileSettings">
                                    <i data-lucide="settings"></i> Settings
                                </a>
                                <a href="#" class="profile-menu-item danger" id="btnLogoutMenu">
                                    <i data-lucide="log-out"></i> Logout
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </header>
        `;
    }

    renderSettingsModal() {
        if (!document.getElementById('settingsModal')) {
            const modalDiv = document.createElement('div');
            modalDiv.id = 'settingsModalContainer';
            modalDiv.innerHTML = `
                <div class="modal-overlay" id="settingsModal">
                    <div class="modal-content" style="max-width: 450px;">
                        <div class="modal-header">
                            <h3>Admin Settings</h3>
                            <button class="action-btn" id="closeSettingsModal"><i data-lucide="x"></i></button>
                        </div>
                        <div class="form-container">
                            <h4 style="margin-bottom: 1rem; color: var(--text-secondary); border-bottom: 1px solid var(--panel-border); padding-bottom: 0.5rem;">Change Password</h4>
                            <form id="changePasswordForm">
                                <div id="passwordAlert" style="display: none; padding: 0.75rem; border-radius: 8px; margin-bottom: 1rem; font-size: 0.85rem;"></div>
                                <div class="form-group" style="margin-bottom:1rem;">
                                    <label class="form-label">Email Address</label>
                                    <input type="email" id="settingEmail" class="form-control" required readonly value="${this.user.email}">
                                </div>
                                <div class="form-group" style="margin-bottom:1rem;">
                                    <label class="form-label">Current Password</label>
                                    <input type="password" id="settingOldPwd" class="form-control" required>
                                </div>
                                <div class="form-group" style="margin-bottom:1rem;">
                                    <label class="form-label">New Password</label>
                                    <input type="password" id="settingNewPwd" class="form-control" required>
                                </div>
                                <button type="submit" class="btn btn-primary" style="width: 100%;">Update Password</button>
                            </form>

                            ${this.user.role === 'admin' ? `
                                <div id="adminSettingsExtra" style="margin-top: 1.5rem; padding-top: 1.5rem; border-top: 1px solid var(--panel-border);">
                                    <h4 style="margin-bottom: 1rem; color: var(--text-secondary);">User Management</h4>
                                    <a href="users.html" class="btn btn-outline" style="width: 100%; text-decoration: none; display: flex; align-items: center; justify-content: center; gap: 0.5rem;">
                                        <i data-lucide="users"></i> Manage All Users
                                    </a>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modalDiv);
        }
    }

    renderProductModal() {
        if (!document.getElementById('globalProductModal')) {
            const modalDiv = document.createElement('div');
            modalDiv.id = 'globalProductModalContainer';
            modalDiv.innerHTML = `
                <div class="modal-overlay" id="globalProductModal">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h3 style="color: #fff;" id="globalModalTitle">Add New Product</h3>
                            <button class="action-btn" id="closeGlobalProductModal"><i data-lucide="x"></i></button>
                        </div>
                        <form id="globalProductForm">
                            <input type="hidden" id="gpId">
                            <div class="modal-body">
                                <div class="form-group full-width">
                                    <label class="form-label">Product Name</label>
                                    <input type="text" id="gpName" class="form-control" required>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">Price (USD)</label>
                                    <input type="number" id="gpPrice" class="form-control" step="0.01" required>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">Processor</label>
                                    <input type="text" id="gpCpu" class="form-control" placeholder="e.g. i9-14900KS" required>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">RAM</label>
                                    <input type="text" id="gpRam" class="form-control" placeholder="e.g. 64GB DDR5" required>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">Storage</label>
                                    <input type="text" id="gpStorage" class="form-control" placeholder="e.g. 2TB NVMe" required>
                                </div>
                                <div class="form-group full-width">
                                    <label class="form-label">Additional Specs</label>
                                    <textarea id="gpSpecs" class="form-control" rows="2" required></textarea>
                                </div>
                                <div class="form-group full-width">
                                    <label class="form-label">Product Image</label>
                                    <input type="file" id="gpImage" class="form-control" accept="image/*">
                                    <input type="hidden" id="gpExistingImage">
                                    <p style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 0.5rem;" id="gpImageHelp">Leave empty to keep existing image</p>
                                </div>
                            </div>
                            <div style="display: flex; justify-content: flex-end; gap: 1rem; margin-top: 1.5rem; border-top: 1px solid var(--panel-border); padding-top: 1.5rem;">
                                <button type="button" class="btn btn-outline" id="cancelGlobalProductModal">Cancel</button>
                                <button type="submit" class="btn btn-primary">Save Product</button>
                            </div>
                        </form>
                    </div>
                </div>
            `;
            document.body.appendChild(modalDiv);
        }
    }

    setupEventListeners() {
        const profileDropdown = document.getElementById('profileDropdown');
        const profileMenu     = document.getElementById('profileMenu');
        const btnLogout       = document.getElementById('btnLogoutMenu');
        const btnSettings     = document.getElementById('btnProfileSettings');
        const sideNavSettings = document.getElementById('sideNavSettings');
        const modal           = document.getElementById('settingsModal');
        const closeModalBtn   = document.getElementById('closeSettingsModal');
        const passwordForm    = document.getElementById('changePasswordForm');

        if (profileDropdown) {
            profileDropdown.addEventListener('click', (e) => {
                e.stopPropagation();
                profileMenu.classList.toggle('active');
                if (profileMenu.classList.contains('active') && this.user.role === 'admin') {
                    this.renderSwitchUserList();
                }
            });
        }

        document.addEventListener('click', () => {
            if (profileMenu) profileMenu.classList.remove('active');
        });

        if (btnLogout) {
            btnLogout.addEventListener('click', (e) => {
                e.preventDefault();
                logout();
            });
        }

        const openSettings = (e) => {
            e.preventDefault();
            modal.classList.add('active');
        };

        if (btnSettings) btnSettings.addEventListener('click', openSettings);
        if (sideNavSettings) sideNavSettings.addEventListener('click', openSettings);

        if (closeModalBtn) closeModalBtn.addEventListener('click', () => modal.classList.remove('active'));
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.classList.remove('active');
            });
        }

        if (passwordForm) {
            passwordForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const alertEl = document.getElementById('passwordAlert');
                const oldPwd = document.getElementById('settingOldPwd').value;
                const newPwd = document.getElementById('settingNewPwd').value;
                const ok = await changePassword(this.user.email, oldPwd, newPwd);
                alertEl.style.display = 'block';
                if (ok) {
                    alertEl.style.cssText = 'display:block;padding:.75rem;border-radius:8px;margin-bottom:1rem;font-size:.85rem;background:rgba(76,209,55,0.1);color:#4cd137;border:1px solid rgba(76,209,55,0.2);';
                    alertEl.textContent = 'Password updated successfully!';
                    passwordForm.reset();
                } else {
                    alertEl.style.cssText = 'display:block;padding:.75rem;border-radius:8px;margin-bottom:1rem;font-size:.85rem;background:rgba(255,71,87,0.1);color:#ff4757;border:1px solid rgba(255,71,87,0.2);';
                    alertEl.textContent = 'Invalid current password.';
                }
            });
        }

        // Global Add Product Trigger (Use custom methods for robustness)
        const sideNavAddProduct = document.getElementById('sideNavAddProduct');
        if (sideNavAddProduct) {
            sideNavAddProduct.addEventListener('click', (e) => {
                e.preventDefault();
                this.openProductModal();
            });
        }

        const closeProductBtn   = document.getElementById('closeGlobalProductModal');
        const cancelProductBtn  = document.getElementById('cancelGlobalProductModal');
        const productForm       = document.getElementById('globalProductForm');
        const productModal      = document.getElementById('globalProductModal');

        if (closeProductBtn) closeProductBtn.addEventListener('click', () => productModal.classList.remove('active'));
        if (cancelProductBtn) cancelProductBtn.addEventListener('click', () => productModal.classList.remove('active'));

        if (productForm) {
            productForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const fileInput = document.getElementById('gpImage');
                let imageBase64 = document.getElementById('gpExistingImage').value;
                
                if (fileInput.files.length > 0) {
                    try {
                        imageBase64 = await fileToBase64(fileInput.files[0]);
                    } catch (error) {
                        alert("Error reading file");
                        return;
                    }
                }

                const id = document.getElementById('gpId').value;
                const productData = {
                    name: document.getElementById('gpName').value,
                    price: parseFloat(document.getElementById('gpPrice').value),
                    processor: document.getElementById('gpCpu').value,
                    ram: document.getElementById('gpRam').value,
                    storage: document.getElementById('gpStorage').value,
                    specs: document.getElementById('gpSpecs').value,
                    image: imageBase64
                };

                try {
                    if (id) {
                        await api.put(`/products/${id}`, productData);
                    } else {
                        await api.post('/products', productData);
                    }
                    invalidateCache(); // Clears memory buffer arrays + explicitly pings EventBus Native System!
                } catch (error) {
                    alert('Server Error: Failed to save product to database. ' + error.message);
                    return;
                }

                productModal.classList.remove('active');
                
                if (this.activePage === 'products') {
                    // Trigger dynamic product page rebuild
                    const mod = await import('./pages/products.js');
                    if (mod && mod.renderTable) await mod.renderTable();
                } else if (!id) {
                    if (confirm('Product added successfully! Go to inventory to see it?')) {
                        if (window.spaNavigate) window.spaNavigate('products.html');
                        else window.location.href = 'products.html';
                    }
                }
            });
        }
    }

    openProductModal(product = null) {
        if (this.user.role === 'viewer') return;
        const productModal = document.getElementById('globalProductModal');
        const productForm = document.getElementById('globalProductForm');
        if (!productModal || !productForm) return;

        document.getElementById('globalModalTitle').textContent = product ? 'Edit Product' : 'Add New Product';
        document.getElementById('gpImageHelp').style.display = product ? 'block' : 'none';
        
        if (product) {
            document.getElementById('gpId').value = product.id;
            document.getElementById('gpName').value = product.name;
            document.getElementById('gpPrice').value = product.price;
            document.getElementById('gpCpu').value = product.processor;
            document.getElementById('gpRam').value = product.ram;
            document.getElementById('gpStorage').value = product.storage;
            document.getElementById('gpSpecs').value = product.specs;
            document.getElementById('gpExistingImage').value = product.image;
            document.getElementById('gpImage').required = false;
        } else {
            productForm.reset();
            document.getElementById('gpId').value = '';
            document.getElementById('gpExistingImage').value = '';
            document.getElementById('gpImage').required = true;
        }
        productModal.classList.add('active');
    }

    async renderSwitchUserList() {
        const listContainer = document.getElementById('switchUserList');
        if (!listContainer) return;

        try {
            const allUsers = await getAllUsers();
            const activeUsers = allUsers.filter(u => u.status === 'active');
            listContainer.innerHTML = activeUsers.map(u => `
                <div class="switch-user-row ${u.email === this.user.email ? 'active' : ''}" onclick="window.doSwitchAdminUser('${u.email}')">
                    <div class="switch-user-info">
                        <div class="switch-user-avatar">${(u.name || u.email).charAt(0).toUpperCase()}</div>
                        <span class="switch-user-email">${u.email}</span>
                    </div>
                    <span class="role-badge" style="font-size:0.6rem; padding:0.1rem 0.4rem; border-radius:4px; ${u.role === 'admin' ? 'color:var(--accent-blue);' : 'color:var(--text-secondary);'}">${u.role}</span>
                </div>
            `).join('');
        } catch (error) {
            listContainer.innerHTML = '<p style="padding:1rem;color:red;font-size:0.8rem;">Failed to load users.</p>';
        }
    }

    applyRBAC() {
        const isAdmin = this.user.role === 'admin';
        const isViewer = this.user.role === 'viewer';
        document.querySelectorAll('[data-role-required]').forEach(el => {
            const required = el.getAttribute('data-role-required');
            if (required === 'admin' && !isAdmin) el.style.display = 'none';
            if (required === 'editor' && isViewer) el.style.display = 'none';
        });
    }

    setPageTitle(title) {
        const titleEl = document.getElementById('page-title-display');
        if (titleEl) titleEl.textContent = title;
        document.title = `${title} - AI Tech Hub Admin`;
    }
}
