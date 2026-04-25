import { getProducts, getOrders } from '../data.js';
import { EventBus } from '../event-bus.js';

export async function render() {
    const ui = window.adminUI;
    if (ui) ui.setPageTitle('Dashboard Overview');

    await renderAll();

    EventBus.on('dataUpdated', async () => {
        if (!document.getElementById('statProducts')) return;
        await renderAll();
    });
}

async function computeStats() {
    const orders = await getOrders();
    const products = await getProducts();

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(today.getTime() - (7 * 24 * 60 * 60 * 1000));
    const fourteenDaysAgo = new Date(today.getTime() - (14 * 24 * 60 * 60 * 1000));

    const getStatsInRange = (start, end) => {
        const rangeOrders = orders.filter(o => {
            const d = new Date(o.date);
            return d >= start && d < end;
        });
        const revenue = rangeOrders.reduce((sum, o) => sum + (parseFloat(o.totalPrice) || 0), 0);
        return { count: rangeOrders.length, revenue };
    };

    const currentWeek = getStatsInRange(sevenDaysAgo, now);
    const previousWeek = getStatsInRange(fourteenDaysAgo, sevenDaysAgo);

    const calculateTrend = (curr, prev) => {
        if (prev === 0) return curr > 0 ? 100 : 0;
        return ((curr - prev) / prev) * 100;
    };

    const totalRevenue = orders.reduce((sum, o) => sum + (parseFloat(o.totalPrice) || 0), 0);
    const uniquePhones = new Set(orders.map(o => o.customer?.phone).filter(Boolean));

    return {
        products: products.length,
        revenue: totalRevenue,
        orders: orders.length,
        customers: uniquePhones.size,
        revenueTrend: calculateTrend(currentWeek.revenue, previousWeek.revenue),
        ordersTrend: calculateTrend(currentWeek.count, previousWeek.count)
    };
}

function formatCurrency(n) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

async function renderStats() {
    const s = await computeStats();
    
    // Safety check because we are in an SPA and elements might be missing
    if (!document.getElementById('statProducts')) return;

    document.getElementById('statProducts').textContent   = s.products;
    document.getElementById('statSales').textContent      = formatCurrency(s.revenue);
    document.getElementById('statOrders').textContent     = s.orders;
    document.getElementById('statCustomers').textContent  = s.customers;

    const renderTrend = (elId, value, suffix = "vs last week") => {
        const el = document.getElementById(elId);
        if (!el) return;
        const isUp = value >= 0;
        el.className = `stat-trend ${isUp ? 'up' : 'down'}`;
        el.innerHTML = `<i data-lucide="trending-${isUp ? 'up' : 'down'}" style="width:12px;height:12px;"></i> ${isUp ? '+' : ''}${value.toFixed(1)}% ${suffix}`;
    };

    const prodTrend = document.getElementById('trendProducts');
    if (prodTrend) prodTrend.textContent = `${s.products} systems active`;
    
    renderTrend('trendSales', s.revenueTrend);
    renderTrend('trendOrders', s.ordersTrend);
    
    const custTrend = document.getElementById('trendCustomers');
    if (custTrend) custTrend.textContent = `${s.customers} unique buyers`;
}

async function renderRecentOrders() {
    const orders = await getOrders();
    const recent = [...orders]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5);
        
    const container = document.getElementById('recentOrdersList');
    if (!container) return;

    if (recent.length === 0) {
        container.innerHTML = '<div class="empty-mini">No orders yet.</div>';
        return;
    }

    container.innerHTML = recent.map(o => {
        const status = o.status || 'pending';
        return `
        <div class="recent-order-row">
            <div class="recent-order-left">
                <strong>${o.customer?.name || 'Customer'}</strong>
                <span>${o.productName} &times; ${o.quantity}</span>
            </div>
            <div class="recent-order-right">
                <strong>${formatCurrency(o.totalPrice)}</strong>
                <span class="badge-${status}">${status}</span>
            </div>
        </div>`;
    }).join('');
}

async function renderTopProducts() {
    const orders = await getOrders();
    const container = document.getElementById('topProductsList');
    if (!container || orders.length === 0) return;

    const tally = {};
    orders.forEach(o => {
        const name = o.productName;
        if (!tally[name]) tally[name] = { qty: 0, revenue: 0 };
        tally[name].qty += parseFloat(o.quantity) || 0;
        tally[name].revenue += parseFloat(o.totalPrice) || 0;
    });

    const sorted = Object.entries(tally).sort((a, b) => b[1].qty - a[1].qty).slice(0, 5);
    container.innerHTML = sorted.map(([name, data], i) => `
        <div class="top-product-row">
            <div class="top-product-rank">${i + 1}</div>
            <div class="top-product-info">
                <strong>${name}</strong>
                <span>${formatCurrency(data.revenue)} revenue</span>
            </div>
            <div class="top-product-qty">${data.qty} sold</div>
        </div>`).join('');
}

let ordersChartInstance = null;
async function renderCharts() {
    const orders = await getOrders();
    const canvas = document.getElementById('ordersChart');
    if(!canvas) return;

    const labels = [];
    const dataMap = {};
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - (i * 24 * 60 * 60 * 1000));
        const label = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
        labels.push(label);
        dataMap[label] = 0;
    }

    orders.forEach(o => {
        const label = new Date(o.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
        if (dataMap.hasOwnProperty(label)) {
            dataMap[label]++;
        }
    });

    const data = labels.map(l => dataMap[l]);

    if (ordersChartInstance) ordersChartInstance.destroy();
    
    // If Chart.js isn't ready due to SPA, we wait or skip
    if (typeof window.Chart === 'undefined') return;
    
    ordersChartInstance = new window.Chart(canvas, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Orders',
                data,
                borderColor: '#00d2ff',
                backgroundColor: 'rgba(0, 210, 255, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 4,
                pointBackgroundColor: '#00d2ff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { 
                legend: { display: false },
                tooltip: { backgroundColor: 'rgba(10, 14, 23, 0.9)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }
            },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#8892a4', stepSize: 1 } },
                x: { grid: { display: false }, ticks: { color: '#8892a4' } }
            }
        }
    });
}

export async function renderAll() {
    await Promise.all([
        renderStats(),
        renderRecentOrders(),
        renderTopProducts(),
        renderCharts()
    ]);
}
