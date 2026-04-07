lucide.createIcons();

// --- CENTRAL DATA STATE ---
let inventory = [
    { id: 1, name: 'Lantus Solostar Insulin', qty: 120, cat: 'Insulin', expiry: '2026-04-12', center: 'Apollo Health', lat: 12.97, lng: 77.59 },
    { id: 2, name: 'Paracetamol 500mg', qty: 500, cat: 'Medicine', expiry: '2026-04-20', center: 'St. Johns Care', lat: 12.93, lng: 77.62 },
    { id: 3, name: 'O-Negative Blood Unit', qty: 15, cat: 'Blood', expiry: '2026-04-09', center: 'Red Cross', lat: 12.95, lng: 77.54 }
];

let transfers = [];
let map = null;
let chartInstances = {};

// --- TAB NAVIGATION ---
window.switchTab = (tab) => {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
    document.getElementById(`tab-${tab}`).classList.remove('hidden');
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    document.getElementById(`btn-${tab}`).classList.add('active');
    
    // Always refresh map and charts when returning to visible tabs
    setTimeout(() => { refreshSystem(); }, 50);
};

// --- MODAL LOGIC (Handling "Amount Needed") ---
window.openClaim = (id) => {
    const item = inventory.find(i => i.id === id);
    document.getElementById('modal-item-id').value = id;
    document.getElementById('modal-item-info').innerText = `${item.name} • ${item.qty} units available at ${item.center}`;
    document.getElementById('claim-dest').value = "";
    document.getElementById('claim-amount').value = "";
    document.getElementById('claim-modal').classList.remove('hidden');
};

window.closeModal = () => document.getElementById('claim-modal').classList.add('hidden');

window.processClaim = () => {
    const id = parseInt(document.getElementById('modal-item-id').value);
    const item = inventory.find(i => i.id === id);
    const dest = document.getElementById('claim-dest').value;
    const needed = parseInt(document.getElementById('claim-amount').value);

    if(!dest || isNaN(needed) || needed <= 0) {
        alert("Please enter valid hospital and quantity.");
        return;
    }

    // SUPPLY vs DEMAND LOGIC
    const distributed = Math.min(needed, item.qty);
    const surplus = item.qty - distributed;

    // Log the Transfer
    transfers.unshift({
        item: item.name,
        qty: distributed,
        from: item.center,
        to: dest,
        coords: [[item.lat, item.lng], [item.lat + (Math.random()*0.04-0.02), item.lng + (Math.random()*0.04-0.02)]]
    });

    // Update Global Inventory
    if (surplus <= 0) {
        inventory = inventory.filter(i => i.id !== id);
    } else {
        item.qty = surplus;
    }

    closeModal();
    refreshSystem();
    alert(`Transfer of ${distributed} units initialized for ${dest}.`);
};

// --- STAFF FORM HANDLER ---
document.getElementById('staff-form').onsubmit = (e) => {
    e.preventDefault();
    const newItem = {
        id: Date.now(),
        name: document.getElementById('in-name').value,
        cat: document.getElementById('in-cat').value,
        qty: parseInt(document.getElementById('in-qty').value),
        expiry: document.getElementById('in-expiry').value,
        center: document.getElementById('in-center').value,
        lat: 12.92 + (Math.random() * 0.1),
        lng: 77.55 + (Math.random() * 0.1)
    };
    inventory.push(newItem);
    e.target.reset();
    refreshSystem();
    switchTab('dash');
};

// --- SYSTEM REFRESH (The Master Sync) ---
function refreshSystem() {
    renderExpiryTable();
    renderMarketplace();
    updateStats();
    initMap();
    initCharts();
}

function updateStats() {
    const totalSaved = transfers.reduce((sum, t) => sum + t.qty, 0);
    document.getElementById('stat-total-saved').innerText = totalSaved;
    document.getElementById('stat-active-req').innerText = transfers.length;
}

// --- RENDERING: EXPIRY TABLE ---
function renderExpiryTable() {
    const tbody = document.getElementById('expiry-table-body');
    const today = new Date();

    tbody.innerHTML = inventory.map(item => {
        const diffDays = Math.ceil((new Date(item.expiry) - today) / (1000 * 60 * 60 * 24));
        let status = "STABLE";
        let color = "text-teal-400";

        if (diffDays <= 5) { status = "CRITICAL"; color = "text-red-500 animate-pulse"; }
        else if (diffDays <= 15) { status = "URGENT"; color = "text-amber-500"; }

        return `
            <tr class="hover:bg-white/5 transition-colors">
                <td class="py-4 text-white font-medium">${item.name}</td>
                <td class="py-4 text-slate-400 font-medium">${item.center}</td>
                <td class="py-4 text-slate-400 font-bold">${item.qty}</td>
                <td class="py-4 text-slate-500">${item.expiry}</td>
                <td class="py-4 font-black uppercase text-[9px] ${color}">${status}</td>
            </tr>
        `;
    }).join('');
}

// --- RENDERING: MARKETPLACE ---
function renderMarketplace() {
    const market = document.getElementById('market-list');
    market.innerHTML = inventory.map(i => `
        <div class="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-2xl hover:border-teal-500/30 transition-all group">
            <div class="flex-grow">
                <p class="text-[11px] font-bold text-white group-hover:text-teal-400 transition-colors">${i.name}</p>
                <div class="flex gap-2 mt-1">
                    <span class="text-[8px] bg-white/5 px-2 py-0.5 rounded text-slate-500 font-bold uppercase">${i.center}</span>
                    <span class="text-[8px] text-teal-500 font-bold uppercase">${i.qty} Units</span>
                </div>
            </div>
            <button onclick="openClaim(${i.id})" class="bg-teal-500 text-slate-900 text-[10px] font-black px-4 py-2 rounded-xl shadow-lg shadow-teal-500/20 active:scale-95 transition-all">CLAIM</button>
        </div>
    `).join('');
}

// --- ANALYTICS: CHARTS ---
function initCharts() {
    // 1. Doughnut: Stock Mix
    const cats = { Medicine: 0, Insulin: 0, Blood: 0 };
    inventory.forEach(i => cats[i.cat] += i.qty);

    const ctx1 = document.getElementById('categoryChart').getContext('2d');
    if (chartInstances.cat) chartInstances.cat.destroy();
    chartInstances.cat = new Chart(ctx1, {
        type: 'doughnut',
        data: {
            labels: Object.keys(cats),
            datasets: [{ data: Object.values(cats), backgroundColor: ['#14b8a6', '#0ea5e9', '#f59e0b'], borderWidth: 0, hoverOffset: 10 }]
        },
        options: { cutout: '82%', plugins: { legend: { display: false } } }
    });

    // 2. Bar: Supply vs. Demand
    const ctx2 = document.getElementById('demandChart').getContext('2d');
    if (chartInstances.demand) chartInstances.demand.destroy();
    chartInstances.demand = new Chart(ctx2, {
        type: 'bar',
        data: {
            labels: ['Total Supply (Nexus)', 'Total Distributed (Saved)'],
            datasets: [{
                label: 'Units',
                data: [inventory.reduce((a, b) => a + b.qty, 0), transfers.reduce((a, b) => a + b.qty, 0)],
                backgroundColor: ['rgba(20, 184, 166, 0.2)', '#14b8a6'],
                borderColor: '#14b8a6',
                borderWidth: 1,
                borderRadius: 12
            }]
        },
        options: {
            scales: {
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#64748b' } },
                x: { grid: { display: false }, ticks: { color: '#64748b' } }
            },
            plugins: { legend: { display: false } }
        }
    });
}

// --- GEOSPATIAL: MAP ---
function initMap() {
    const container = L.DomUtil.get('map');
    if(container != null) { container._leaflet_id = null; }
    map = L.map('map', { zoomControl: false }).setView([12.95, 77.58], 11);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png').addTo(map);

    inventory.forEach(i => {
        L.circleMarker([i.lat, i.lng], { radius: 7, color: '#14b8a6', fillOpacity: 0.8 }).addTo(map)
         .bindPopup(`<b style="color:#000">${i.name}</b><br><span style="color:#666">${i.center}</span>`);
    });

    transfers.forEach(t => {
        L.polyline(t.coords, { color: '#14b8a6', weight: 2, dashArray: '5, 10', opacity: 0.5 }).addTo(map);
    });
}

document.addEventListener('DOMContentLoaded', () => { refreshSystem(); lucide.createIcons(); });