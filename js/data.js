import { api } from './api.js';
import { EventBus } from './event-bus.js';

let cachedProducts = null;
let cachedOrders = null;

export function invalidateCache() {
    cachedProducts = null;
    cachedOrders = null;
    EventBus.emit('dataUpdated', { source: 'all' });
}

export async function getProducts(forceRefresh = true) {
    if (cachedProducts && !forceRefresh) return cachedProducts;
    const products = await api.get('/products');
    cachedProducts = products;
    return products;
}

export async function getProduct(id) {
    if (cachedProducts) {
        const found = cachedProducts.find(p => p.id == id || `p${p.id}` === id);
        if (found) return found;
    }
    const products = await getProducts();
    return products.find(p => p.id == id || `p${p.id}` === id) || null;
}

export function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            resolve(null);
            return;
        }
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

// ── ORDERS ─────────────────────────────────────────────────────────

export async function saveOrder(orderData) {
    const newOrder = await api.post('/orders', orderData);
    cachedOrders = await api.get('/orders');
    EventBus.emit('dataUpdated', { source: 'orders' });
    return newOrder;
}

export async function getOrders(forceRefresh = true) {
    if (cachedOrders && !forceRefresh) return cachedOrders;
    const orders = await api.get('/orders');
    cachedOrders = orders;
    return orders;
}

export async function deleteOrder(orderId) {
    await api.delete(`/orders/${orderId}`);
    cachedOrders = await api.get('/orders');
    EventBus.emit('dataUpdated', { source: 'orders' });
    return { msg: "Order deleted" };
}

export async function updateOrderStatus(orderId, status) {
    const res = await api.patch(`/orders/${orderId}`, { status });
    cachedOrders = await api.get('/orders');
    EventBus.emit('dataUpdated', { source: 'orders' });
    return res;
}
