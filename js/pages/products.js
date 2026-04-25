import { getProducts, getProduct } from '../data.js';
import { api } from '../api.js';
import { EventBus } from '../event-bus.js';

let products = [];

const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
};

export async function renderTable() {
    products = await getProducts(); 
    
    // Safety check for UI elements
    const totalCountEl = document.getElementById('totalCount');
    const totalValueEl = document.getElementById('totalValue');
    const tbody = document.getElementById('tableBody');
    
    if (!tbody) return;

    if (totalCountEl) totalCountEl.textContent = products.length;
    const totalVal = products.reduce((acc, p) => acc + (parseFloat(p.price) || 0), 0);
    if (totalValueEl) totalValueEl.textContent = formatCurrency(totalVal);

    if (products.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:3rem; color:var(--text-secondary);">No products in database.</td></tr>`;
        return;
    }

    const defaultImg = 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&q=80&w=200';
    const ui = window.adminUI;
    const user = ui ? ui.user : { role: 'viewer' };
    const canEdit = user.role === 'admin' || user.role === 'editor';
    const canDelete = user.role === 'admin';

    tbody.innerHTML = products.map(p => `
        <tr>
            <td><img src="${p.image || defaultImg}" class="img-preview" alt="${p.name}" onerror="this.src='${defaultImg}'"></td>
            <td><strong>${p.name}</strong></td>
            <td style="color: var(--accent-blue); font-weight:700;">${formatCurrency(p.price)}</td>
            <td>${p.processor}</td>
            <td>
                <div style="font-size: 0.9em">${p.ram}</div>
                <div style="font-size: 0.8em; color: var(--text-secondary)">${p.storage}</div>
            </td>
            <td>
                <div style="display: flex; gap: 0.5rem;">
                    ${canEdit ? `<button class="action-btn edit-btn" data-id="${p.id}" title="Edit"><i data-lucide="edit-2"></i></button>` : ''}
                    ${canDelete ? `<button class="action-btn delete delete-btn" data-id="${p.id}" title="Delete"><i data-lucide="trash-2"></i></button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');

    if (window.lucide) window.lucide.createIcons();
    attachEventListeners();
}

const attachEventListeners = () => {
    const ui = window.adminUI;
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.onclick = async (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            try {
                const product = await getProduct(id);
                if (product && ui) ui.openProductModal(product);
            } catch (error) {
                alert("Failed to fetch product details: " + error.message);
            }
        };
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.onclick = async (e) => {
            if (confirm('Are you sure you want to delete this system?')) {
                const id = e.currentTarget.getAttribute('data-id');
                try {
                    await api.delete(`/products/${id}`);
                    await renderTable();
                } catch (error) {
                    alert("Failed to delete product: " + error.message);
                }
            }
        };
    });
};

export async function render() {
    const ui = window.adminUI;
    if (ui) ui.setPageTitle('System Inventory');

    const addBtnToolbar = document.getElementById('addBtnToolbar');
    if (addBtnToolbar) {
        addBtnToolbar.onclick = () => {
            if (ui) ui.openProductModal();
        };
    }

    await renderTable();

    EventBus.on('dataUpdated', async () => {
        if (!document.getElementById('tableBody')) return;
        await renderTable();
    });
}
