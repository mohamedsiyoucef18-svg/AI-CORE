import { getOrders, deleteOrder, updateOrderStatus } from '../data.js';
import { EventBus } from '../event-bus.js';

let currentFilter = 'all';

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export async function renderOrders() {
    try {
        const ui = window.adminUI;
        if (!ui) return;
        const user = ui.user;

        const canComplete = user.role === 'admin' || user.role === 'editor';
        const canDelete = user.role === 'admin';

        const allOrders = await getOrders();
        const filtered = currentFilter === 'all' ? allOrders :
            allOrders.filter(o => (o.status || 'pending') === currentFilter);

        const ordersCountEl = document.getElementById('ordersCount');
        if (ordersCountEl) {
            ordersCountEl.textContent = `${allOrders.length} total order${allOrders.length !== 1 ? 's' : ''} — showing ${filtered.length}`;
        }

        const tbody = document.getElementById('ordersBody');
        const emptyState = document.getElementById('emptyState');
        const tableContainer = document.getElementById('ordersTableContainer');

        if (!tbody) return; // Prevent errors if traversing away

        if (filtered.length === 0) {
            if (tableContainer) tableContainer.style.display = 'none';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }

        if (tableContainer) tableContainer.style.display = 'block';
        if (emptyState) emptyState.style.display = 'none';

        tbody.innerHTML = filtered.map(order => {
            const status = order.status || 'pending';
            const isCompleted = status === 'completed';
            const oId = order.orderId || order.order_id;

            return `
            <tr data-id="${oId}">
                <td style="font-family: monospace; color: var(--accent-purple); font-size: 0.85rem;">${oId}</td>
                <td>
                    <div class="order-product-info">
                        <strong>${order.customer?.name || '—'}</strong>
                        <span><i data-lucide="phone" style="width:12px; height:12px;"></i> ${order.customer?.phone || '—'}</span>
                    </div>
                </td>
                <td>
                    <div class="order-product-info">
                        <strong>${order.productName}</strong>
                        <span>ID: ${order.productId}</span>
                    </div>
                </td>
                <td style="text-align: center; font-weight: 700;">${order.quantity}</td>
                <td class="total-price">${formatCurrency(order.totalPrice)}</td>
                <td>
                    <div class="order-product-info">
                        <strong>${order.customer?.wilaya || '—'}</strong>
                        <span>${order.customer?.commune || '—'}</span>
                    </div>
                </td>
                <td style="font-size: 0.85rem; color: var(--text-secondary);">${formatDate(order.date)}</td>
                <td>
                    <span class="status-badge ${isCompleted ? 'status-completed' : 'status-pending'}">
                        <i data-lucide="${isCompleted ? 'check-circle' : 'clock'}" style="width:12px; height:12px;"></i>
                        ${isCompleted ? 'Completed' : 'Pending'}
                    </span>
                </td>
                <td>
                    <div class="action-group">
                        ${(!isCompleted && canComplete) ? `<button class="btn-complete" title="Mark as Completed" onclick="window.markComplete('${oId}')">
                            <i data-lucide="check" style="width:14px; height:14px;"></i>
                        </button>` : ''}
                        ${canDelete ? `<button class="btn-delete" title="Delete Order" onclick="window.removeOrder('${oId}')">
                            <i data-lucide="trash-2" style="width:14px; height:14px;"></i>
                        </button>` : ''}
                        ${(!canComplete && !canDelete) ? '<span style="color:var(--text-secondary); font-size:0.8rem; font-style:italic;">Read Only</span>' : ''}
                    </div>
                </td>
            </tr>`;
        }).join('');

        if (window.lucide) window.lucide.createIcons();
    } catch (error) {
        console.error("Order Load Error:", error);
    }
}

export async function render() {
    currentFilter = 'all'; 
    const ui = window.adminUI;
    if (ui) ui.setPageTitle('Orders Management');

    window.markComplete = async (orderId) => {
        await updateOrderStatus(orderId, 'completed');
        await renderOrders();
    };

    window.removeOrder = async (orderId) => {
        if (confirm('Are you sure you want to delete this order?')) {
            await deleteOrder(orderId);
            await renderOrders();
        }
    };

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.onclick = async () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            await renderOrders();
        };
    });

    const clearAllBtn = document.getElementById('clearAllBtn');
    if (clearAllBtn) clearAllBtn.remove(); 

    await renderOrders();

    EventBus.on('dataUpdated', async () => {
        if (!document.getElementById('ordersBody')) return;
        await renderOrders();
    });
}
