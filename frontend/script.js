// script.js - Dynamic Integrations with Node.js Backend

const API_URL = 'http://localhost:5000/api';
let cart = [];

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

// On Document Load, determine what to fetch based on current page
document.addEventListener('DOMContentLoaded', () => {
    // Auth Guard
    const userRole = localStorage.getItem('userRole');
    const isLoginPage = window.location.pathname.endsWith('login.html');
    
    if (!userRole && !isLoginPage) {
        window.location.href = 'login.html';
        return;
    }

    const fleetContainer = document.getElementById('fleetContainer');
    const vehicleList = document.getElementById('vehicleList');
    const statsGrid = document.querySelector('.stats-grid'); // Exists only on admin page
    
    if (fleetContainer) {
        // We are on index.html
        fetchVehiclesForHome();
    }
    
    if (vehicleList || statsGrid) {
        // We are on admin.html
        fetchVehiclesForAdmin();
        fetchStats();
        fetchOrdersForAdmin();
    }
});

// ==== HOME PAGE LOGIC ====

async function fetchVehiclesForHome() {
    const container = document.getElementById('fleetContainer');
    try {
        const res = await fetch(`${API_URL}/vehicles`);
        const vehicles = await res.json();
        
        container.innerHTML = ''; // Clear loading state
        
        // Group vehicles by category, explicitly showing all default sections
        const categories = { 'Car': [], 'Bike': [], 'SUV': [], 'Truck': [] };
        vehicles.forEach(v => {
            const type = v.type || 'Other';
            if(!categories[type]) categories[type] = [];
            categories[type].push(v);
        });
        
        for (const [type, typeVehicles] of Object.entries(categories)) {
            const categorySection = document.createElement('div');
            categorySection.className = 'category-section';
            
            if (typeVehicles.length === 0) {
                categorySection.innerHTML = `
                    <h3 style="text-align: left; margin-top: 2rem; border-bottom: 2px solid var(--border); padding-bottom: 0.5rem;">${type}s</h3>
                    <p class="detail" style="margin-top: 1rem; color: var(--text-muted); font-style: italic;">No ${type}s currently available in the fleet.</p>
                `;
                container.appendChild(categorySection);
                continue;
            }

            categorySection.innerHTML = `
                <h3 style="text-align: left; margin-top: 2rem; border-bottom: 2px solid var(--border); padding-bottom: 0.5rem;">${type}s</h3>
                <div class="simple-grid" style="margin-top: 1rem;"></div>
            `;
            const grid = categorySection.querySelector('.simple-grid');
            
            typeVehicles.forEach(vehicle => {
                const card = document.createElement('div');
                card.className = 'simple-card';
                
                let badgeClass = 'sports';
                if (vehicle.type.toLowerCase() === 'suv') badgeClass = 'suv';
                if (vehicle.type.toLowerCase() === 'car' || vehicle.type.toLowerCase() === 'sedan') badgeClass = 'sedan';
                
                card.innerHTML = `
                    <div class="card-header">
                        <h3>${vehicle.name}</h3>
                        <span class="badge ${badgeClass}">${vehicle.type}</span>
                    </div>
                    <div class="card-body">
                        <p class="detail">Comfortable seating</p>
                        <p class="detail">Available now</p>
                    </div>
                    <div class="card-footer">
                        <div class="price"><span>${formatCurrency(vehicle.pricePerDay)}</span>/day</div>
                        <button class="btn outline" onclick="addToCart('${vehicle._id}', '${vehicle.name}', ${vehicle.pricePerDay})">Add to Cart</button>
                    </div>
                `;
                grid.appendChild(card);
            });
            container.appendChild(categorySection);
        }
        
    } catch (err) {
        container.innerHTML = `<p class="detail" style="color:red;">Failed to load vehicles. Ensure backend server is running.</p>`;
    }
}

function addToCart(id, name, price) {
    cart.push({ id, name, price });
    updateCartUI();
    alert(`${name} added to your cart!`);
}

function removeFromCart(index) {
    cart.splice(index, 1);
    updateCartUI();
    if(cart.length === 0) closeCheckout();
    else openCheckout(); // re-render
}

function updateCartUI() {
    const btn = document.getElementById('cartBtn');
    if (btn) btn.innerText = `Cart (${cart.length})`;
}

function openCheckout() {
    if (cart.length === 0) {
        alert("Your cart is empty. Add some vehicles first!");
        return;
    }
    const modal = document.getElementById('checkoutModal');
    const list = document.getElementById('cartItemsList');
    
    list.innerHTML = '';
    cart.forEach((item, index) => {
        list.innerHTML += `
            <div class="cart-item">
                <div>
                    <h4>${item.name}</h4>
                    <p>${formatCurrency(item.price)} / day</p>
                </div>
                <button class="btn danger small" type="button" onclick="removeFromCart(${index})">Remove</button>
            </div>
        `;
    });
    
    calculateTotal();
    modal.style.display = 'block';
}

function closeCheckout() {
    document.getElementById('checkoutModal').style.display = 'none';
}

function calculateTotal() {
    const days = parseInt(document.getElementById('checkoutDays').value, 10) || 1;
    const baseTotal = cart.reduce((sum, item) => sum + item.price, 0);
    const finalTotal = baseTotal * days;
    document.getElementById('checkoutTotal').innerText = formatCurrency(finalTotal);
    return finalTotal;
}

async function processCheckout(event) {
    event.preventDefault();
    if (cart.length === 0) return;

    const name = document.getElementById('checkoutName').value;
    const date = document.getElementById('checkoutDate').value;
    const days = parseInt(document.getElementById('checkoutDays').value, 10) || 1;
    const email = localStorage.getItem('userEmail') || 'unknown@user.com';

    document.getElementById('payBtn').innerText = 'Processing...';

    try {
        const promises = cart.map(item => {
            return fetch(`${API_URL}/orders`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    vehicleId: item.id,
                    vehicleName: item.name,
                    price: item.price * days,
                    pickupDate: date,
                    userEmail: email,
                    userName: name,
                    days: days
                })
            });
        });

        await Promise.all(promises);

        alert(`Success! You have booked ${cart.length} vehicles for ${days} days.`);
        
        cart = [];
        updateCartUI();
        closeCheckout();
        document.getElementById('checkoutForm').reset();
        document.getElementById('payBtn').innerText = 'Pay & Book Now';
        
    } catch (err) {
        alert("Server error occurred during checkout.");
        document.getElementById('payBtn').innerText = 'Pay & Book Now';
    }
}

// ==== ADMIN PAGE LOGIC ====

async function fetchVehiclesForAdmin() {
    const list = document.getElementById('vehicleList');
    try {
        const res = await fetch(`${API_URL}/vehicles`);
        const vehicles = await res.json();
        
        list.innerHTML = '';
        
        if (vehicles.length === 0) {
            list.innerHTML = '<p style="color:var(--text-muted);">No vehicles in fleet.</p>';
            return;
        }

        const categories = { 'Car': [], 'Bike': [], 'SUV': [], 'Truck': [] };
        vehicles.forEach(v => {
            const type = v.type || 'Other';
            if(!categories[type]) categories[type] = [];
            categories[type].push(v);
        });
        
        for (const [type, typeVehicles] of Object.entries(categories)) {
            const catDiv = document.createElement('div');
            catDiv.style.marginBottom = '2rem';
            let emptyMessage = typeVehicles.length === 0 ? '<p style="color:var(--text-muted); padding: 1rem; text-align: center;">No vehicles in this section.</p>' : '';
            catDiv.innerHTML = `
                <h4 style="margin-bottom: 0.8rem; border-bottom: 1px solid var(--border); padding-bottom: 0.4rem; color: var(--text-muted); font-size: 1.1rem;">🚘 ${type}s (${typeVehicles.length})</h4>
                <ul class="vehicle-list" style="max-height: 250px; overflow-y: auto; padding-right: 0.5rem; list-style: none;">${emptyMessage}</ul>
            `;
            const ul = catDiv.querySelector('ul');
            
            typeVehicles.forEach(vehicle => {
                const li = document.createElement('li');
                li.innerHTML = `
                    <div class="v-info">
                        <strong>${vehicle.name}</strong> <span class="badge" style="background:rgba(255,255,255,0.1);">${vehicle.type}</span> - ${formatCurrency(vehicle.pricePerDay)}/day
                    </div>
                    <button class="btn danger small" onclick="removeVehicle('${vehicle._id}', '${vehicle.name}')">Remove</button>
                `;
                ul.appendChild(li);
            });
            list.appendChild(catDiv);
        }
    } catch (err) {
        list.innerHTML = `<p style="color:red; padding: 1rem;">Failed to connect to backend.</p>`;
    }
}

async function fetchStats(startDate = null, endDate = null) {
    try {
        let url = `${API_URL}/stats`;
        if (startDate && endDate) {
            url += `?startDate=${startDate}&endDate=${endDate}`;
        } else if (startDate) {
            url += `?startDate=${startDate}`;
        } else if (endDate) {
            url += `?endDate=${endDate}`;
        } else {
            // Default to today
            const today = new Date();
            const todayStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
            url += `?startDate=${todayStr}&endDate=${todayStr}`;
        }

        const res = await fetch(url);
        const stats = await res.json();
        
        document.getElementById('totalOrders').innerText = stats.ordersCount;
        document.getElementById('totalRevenue').innerText = formatCurrency(stats.totalRevenue);
        document.getElementById('activeVehicles').innerText = stats.activeVehicles;
        
    } catch (err) {
        console.error("Failed to load stats", err);
    }
}

async function fetchOrdersForAdmin(startDate = null, endDate = null) {
    const ordersList = document.getElementById('userOrdersList');
    if (!ordersList) return;
    
    try {
        let url = `${API_URL}/orders`;
        if (startDate && endDate) {
            url += `?startDate=${startDate}&endDate=${endDate}`;
        } else if (startDate) {
            url += `?startDate=${startDate}`;
        } else if (endDate) {
            url += `?endDate=${endDate}`;
        } else {
            // Default to today
            const today = new Date();
            const todayStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
            url += `?startDate=${todayStr}&endDate=${todayStr}`;
            
            // Auto fill inputs if empty
            const startInput = document.getElementById('filterStartDate');
            const endInput = document.getElementById('filterEndDate');
            if (startInput && !startInput.value) startInput.value = todayStr;
            if (endInput && !endInput.value) endInput.value = todayStr;
        }

        const res = await fetch(url);
        const orders = await res.json();
        
        ordersList.innerHTML = '';
        
        if (orders.length === 0) {
            ordersList.innerHTML = `<p style="padding: 1rem; color: var(--text-muted);">No bookings found for the selected date range.</p>`;
            return;
        }

        let tableHTML = `
            <table style="width: 100%; border-collapse: collapse; text-align: left; min-width: 800px;">
                <thead>
                    <tr style="background: rgba(0,0,0,0.02);">
                        <th style="padding: 12px; border-bottom: 2px solid var(--border);">Name</th>
                        <th style="padding: 12px; border-bottom: 2px solid var(--border);">Vehicle Booked</th>
                        <th style="padding: 12px; border-bottom: 2px solid var(--border);">Pickup Date</th>
                        <th style="padding: 12px; border-bottom: 2px solid var(--border);">Days</th>
                        <th style="padding: 12px; border-bottom: 2px solid var(--border);">Transaction Date</th>
                        <th style="padding: 12px; border-bottom: 2px solid var(--border);">Total Price</th>
                    </tr>
                </thead>
                <tbody>
        `;

        orders.forEach(o => {
            const name = o.userName || 'Unknown';
            const pickup = new Date(o.pickupDate).toLocaleDateString();
            const transaction = new Date(o.orderedAt).toLocaleString();
            tableHTML += `
                <tr style="border-bottom: 1px solid var(--border);">
                    <td style="padding: 12px; font-weight: 600;">👤 ${name}</td>
                    <td style="padding: 12px; font-weight: 600;">${o.vehicleName}</td>
                    <td style="padding: 12px;">${pickup}</td>
                    <td style="padding: 12px;">${o.days || 1}</td>
                    <td style="padding: 12px; color: var(--text-muted); font-size: 0.9rem;">${transaction}</td>
                    <td style="padding: 12px; font-weight: 600; color: var(--success);">${formatCurrency(o.price)}</td>
                </tr>
            `;
        });

        tableHTML += `</tbody></table>`;
        ordersList.innerHTML = tableHTML;
        
    } catch (err) {
        ordersList.innerHTML = `<p style="color:red; padding: 1rem;">Failed to fetch user bookings.</p>`;
    }
}

function applyDateFilter() {
    const start = document.getElementById('filterStartDate').value;
    const end = document.getElementById('filterEndDate').value;
    fetchOrdersForAdmin(start, end);
    fetchStats(start, end);
}

function clearDateFilter() {
    document.getElementById('filterStartDate').value = '';
    document.getElementById('filterEndDate').value = '';
    fetchOrdersForAdmin();
    fetchStats();
}



async function addVehicle(event) {
    event.preventDefault();
    const name = document.getElementById('newCarName').value;
    const type = document.getElementById('newCarType').value;
    const pricePerDay = document.getElementById('newCarPrice').value;

    try {
        const res = await fetch(`${API_URL}/vehicles`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, type, pricePerDay })
        });
        
        if (res.ok) {
            alert(`${name} added to fleet!`);
            document.getElementById('newCarName').value = '';
            document.getElementById('newCarPrice').value = '';
            
            // Refresh admin data
            fetchVehiclesForAdmin();
            fetchStats();
        } else {
            alert("Failed to add vehicle.");
        }
    } catch(err) {
        alert("Server error occurred.");
    }
}

async function removeVehicle(id, name) {
    if (!confirm(`Are you sure you want to delete ${name}?`)) return;

    try {
        const res = await fetch(`${API_URL}/vehicles/${id}`, {
            method: 'DELETE'
        });
        
        if (res.ok) {
            alert(`${name} removed.`);
            // Refresh admin data
            fetchVehiclesForAdmin();
            fetchStats();
        } else {
            alert("Failed to delete vehicle.");
        }
    } catch (err) {
        alert("Server error occurred.");
    }
}

// ==== AUTH LOGIC ====
function handleLogin(event) {
    event.preventDefault();
    const role = document.getElementById('roleSelect').value;
    const email = document.getElementById('emailInput').value;
    localStorage.setItem('userRole', role);
    localStorage.setItem('userEmail', email);
    if(role === 'admin') window.location.href = "admin.html";
    else window.location.href = "index.html";
}

function handleLogout() {
    localStorage.removeItem('userRole');
    localStorage.removeItem('userEmail');
    window.location.href = "login.html";
}
