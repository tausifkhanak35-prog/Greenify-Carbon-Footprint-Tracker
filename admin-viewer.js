// ============================================================
// admin-viewer.js - Admin Dashboard to view all user reports
// ============================================================

let currentAdmin = null;
let allReports = [];
let allUsers = {};

// ============================================================
// INIT - Check admin access
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    const session = localStorage.getItem('gfy_session');
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    currentAdmin = JSON.parse(session);

    // Check if user is admin
    if (!currentAdmin.isAdmin) {
        alert('⛔ Access Denied. Admin privileges required.');
        window.location.href = 'dashboard.html';
        return;
    }

    // Set admin name
    document.getElementById('adminName').textContent = `👨‍💼 ${currentAdmin.name}`;

    // Load all data
    loadAllData();

    // Setup search
    const searchBox = document.getElementById('searchBox');
    if (searchBox) {
        searchBox.addEventListener('input', filterReports);
    }
});

// ============================================================
// LOAD ALL DATA
// ============================================================
function loadAllData() {
    // Load all reports from global storage
    const key = 'gfy_all_reports';
    const raw = localStorage.getItem(key);
    allReports = raw ? JSON.parse(raw) : [];

    // Load all users
    const usersKey = 'gfy_users';
    const usersRaw = localStorage.getItem(usersKey);
    const registeredUsers = usersRaw ? JSON.parse(usersRaw) : {};

    // Combine with demo users
    allUsers = {
        'user@greenify.com': { name: 'Demo User', role: 'Student' },
        'admin@greenify.com': { name: 'Admin User', role: 'Admin' },
        ...registeredUsers
    };

    // Update stats
    updateAdminStats();

    // Render table
    renderReportsTable();
}

// ============================================================
// UPDATE ADMIN STATS
// ============================================================
function updateAdminStats() {
    // Total unique users who have submitted
    const uniqueUsers = new Set(allReports.map(r => r.userId));
    const totalUsersEl = document.getElementById('totalUsers');
    if (totalUsersEl) totalUsersEl.textContent = uniqueUsers.size;

    // Total reports
    const totalReportsEl = document.getElementById('totalReports');
    if (totalReportsEl) totalReportsEl.textContent = allReports.length;

    // Total carbon tracked
    const totalCarbon = allReports.reduce((sum, r) => sum + (r.total || 0), 0);
    const totalCarbonEl = document.getElementById('totalCarbon');
    if (totalCarbonEl) totalCarbonEl.textContent = `${formatNumber(totalCarbon)} kg`;

    // This month's reports
    const now = new Date();
    const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthReports = allReports.filter(r => {
        const reportDate = new Date(r.createdAt);
        const reportMonth = `${reportDate.getFullYear()}-${String(reportDate.getMonth() + 1).padStart(2, '0')}`;
        return reportMonth === thisMonth;
    });
    const monthReportsEl = document.getElementById('monthReports');
    if (monthReportsEl) monthReportsEl.textContent = monthReports.length;
}

// ============================================================
// RENDER REPORTS TABLE
// ============================================================
function renderReportsTable(filteredReports = null) {
    const tbody = document.getElementById('reportsTable');
    if (!tbody) return;

    const reports = filteredReports || allReports;

    if (reports.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty">
                        <div class="empty-icon">📋</div>
                        <p>No reports submitted yet. Users will appear here once they complete calculations.</p>
                    </div>
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = reports.map(report => {
        const user = allUsers[report.userId] || { name: report.userName || 'Unknown User', role: 'User' };
        const date = new Date(report.createdAt);
        const dateStr = date.toLocaleDateString('en-US', { 
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
        });

        return `
            <tr>
                <td>
                    <div class="user-cell">
                        <div class="user-avatar">👤</div>
                        <div>
                            <div class="user-name">${user.name}</div>
                            <div class="user-email">${report.userId}</div>
                        </div>
                    </div>
                </td>
                <td>${dateStr}</td>
                <td>
                    <span class="badge" style="font-size:1rem;padding:0.5rem 1rem;">
                        ${formatNumber(report.total)} kg CO₂
                    </span>
                </td>
                <td>
                    <div class="breakdown-cell">
                        <span class="breakdown-badge">🚗 ${formatNumber(report.breakdown.transportation.amount)} kg</span>
                        <span class="breakdown-badge">⚡ ${formatNumber(report.breakdown.energy.amount)} kg</span>
                        <span class="breakdown-badge">🍽️ ${formatNumber(report.breakdown.food.amount)} kg</span>
                        <span class="breakdown-badge">🗑️ ${formatNumber(Math.abs(report.breakdown.waste.amount))} kg</span>
                    </div>
                </td>
                <td>
                    <button class="btn-view" onclick="viewReportDetails('${report.id}')">
                        👁️ View Details
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

// ============================================================
// FILTER REPORTS
// ============================================================
function filterReports() {
    const searchTerm = document.getElementById('searchBox').value.toLowerCase().trim();
    
    if (!searchTerm) {
        renderReportsTable();
        return;
    }

    const filtered = allReports.filter(report => {
        const user = allUsers[report.userId] || { name: report.userName || '' };
        const userName = user.name.toLowerCase();
        const userEmail = report.userId.toLowerCase();
        
        return userName.includes(searchTerm) || userEmail.includes(searchTerm);
    });

    renderReportsTable(filtered);
}

// ============================================================
// VIEW REPORT DETAILS
// ============================================================
function viewReportDetails(reportId) {
    const report = allReports.find(r => r.id === reportId);
    if (!report) return;

    const user = allUsers[report.userId] || { name: report.userName || 'Unknown User', role: 'User' };
    const date = new Date(report.createdAt);
    const dateStr = date.toLocaleDateString('en-US', { 
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });

    const modalBody = document.getElementById('modalBody');
    if (!modalBody) return;

    modalBody.innerHTML = `
        <div class="detail-section">
            <div class="detail-label">User Information</div>
            <div class="detail-value">${user.name}</div>
            <div style="font-size:0.9rem;color:var(--text-sec);margin-top:0.3rem;">
                📧 ${report.userId} • 👤 ${user.role}
            </div>
        </div>

        <div class="detail-section">
            <div class="detail-label">Report Date</div>
            <div class="detail-value">📅 ${dateStr}</div>
        </div>

        <div class="detail-large">
            ${formatNumber(report.total)} kg CO₂
            <div style="font-size:1rem;font-weight:600;color:var(--text-sec);margin-top:0.5rem;">
                Total Monthly Carbon Footprint
            </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:1rem;margin-bottom:1.5rem;">
            <div class="detail-section">
                <div class="detail-label">🚗 Transportation</div>
                <div class="detail-value">${formatNumber(report.breakdown.transportation.amount)} kg CO₂</div>
                <div style="font-size:0.85rem;color:var(--text-sec);margin-top:0.5rem;">
                    ${report.breakdown.transportation.type}<br>
                    ${report.breakdown.transportation.distance} km ${report.breakdown.transportation.frequency}
                </div>
            </div>

            <div class="detail-section">
                <div class="detail-label">⚡ Energy</div>
                <div class="detail-value">${formatNumber(report.breakdown.energy.amount)} kg CO₂</div>
                <div style="font-size:0.85rem;color:var(--text-sec);margin-top:0.5rem;">
                    ${report.breakdown.energy.type}<br>
                    ${report.breakdown.energy.consumption} kWh/month
                </div>
            </div>

            <div class="detail-section">
                <div class="detail-label">🍽️ Food</div>
                <div class="detail-value">${formatNumber(report.breakdown.food.amount)} kg CO₂</div>
                <div style="font-size:0.85rem;color:var(--text-sec);margin-top:0.5rem;">
                    ${report.breakdown.food.type}<br>
                    ${report.breakdown.food.weeklyAmount} kg/week
                </div>
            </div>

            <div class="detail-section">
                <div class="detail-label">🗑️ Waste</div>
                <div class="detail-value">${formatNumber(Math.abs(report.breakdown.waste.amount))} kg CO₂</div>
                <div style="font-size:0.85rem;color:var(--text-sec);margin-top:0.5rem;">
                    ${report.breakdown.waste.type}<br>
                    ${report.breakdown.waste.weeklyAmount} kg/week
                </div>
            </div>
        </div>

        <div style="text-align:center;padding-top:1rem;border-top:2px solid var(--bg-sec);">
            <button class="btn-primary" onclick="closeModal()" style="padding:0.875rem 2.5rem;">
                Close
            </button>
        </div>
    `;

    // Show modal
    const modal = document.getElementById('detailModal');
    if (modal) modal.classList.add('show');
}

// ============================================================
// CLOSE MODAL
// ============================================================
function closeModal() {
    const modal = document.getElementById('detailModal');
    if (modal) modal.classList.remove('show');
}

// Close modal on background click
document.getElementById('detailModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'detailModal') closeModal();
});

// ============================================================
// EXPORT ALL DATA
// ============================================================
function exportAllData() {
    if (allReports.length === 0) {
        alert('⚠️ No data to export');
        return;
    }

    // Create comprehensive CSV
    const csv = [
        // Header
        ['Greenify Admin Report - Exported on ' + new Date().toLocaleString()],
        [''],
        ['User Name', 'User Email', 'Date', 'Total CO₂ (kg)', 'Transportation (kg)', 'Energy (kg)', 'Food (kg)', 'Waste (kg)'],
        
        // Data rows
        ...allReports.map(report => {
            const user = allUsers[report.userId] || { name: report.userName || 'Unknown' };
            const date = new Date(report.createdAt).toLocaleString('en-US');
            
            return [
                user.name,
                report.userId,
                date,
                formatNumber(report.total),
                formatNumber(report.breakdown.transportation.amount),
                formatNumber(report.breakdown.energy.amount),
                formatNumber(report.breakdown.food.amount),
                formatNumber(Math.abs(report.breakdown.waste.amount))
            ];
        })
    ].map(row => row.join(',')).join('\n');

    // Download CSV
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `greenify-admin-export-${Date.now()}.csv`;
    a.click();

    alert('✅ Data exported successfully!');
}

// ============================================================
// LOGOUT
// ============================================================
function logout() {
    localStorage.removeItem('gfy_session');
    window.location.href = 'login.html';
}

// ============================================================
// UTILITY FUNCTIONS
// ============================================================
function formatNumber(num, decimals = 2) {
    if (isNaN(num)) return '0.00';
    return Number(num).toFixed(decimals);
}

// Make functions global
window.viewReportDetails = viewReportDetails;
window.closeModal = closeModal;
window.exportAllData = exportAllData;
window.logout = logout;
```

---

## ✅ **PERFECT! Now your complete flow works like this:**

### **🔄 USER FLOW:**

1. **Login** → User logs in with `user@greenify.com` / `user123`
2. **Welcome Screen** → Sees home with quick stats
3. **Click "Start New Calculation"** → Enters 4-step wizard
4. **Step 1: Transportation** → Fills vehicle type, distance, frequency
5. **Step 2: Energy** → Fills energy source, consumption
6. **Step 3: Food** → Fills food type, weekly amount
7. **Step 4: Waste** → Fills waste type, weekly amount
8. **Generate Report** → Sees beautiful complete report with ALL 4 categories
9. **Save Report** → Report saved to history
10. **View History** → Can see all past reports, view details, delete

---

### **👨‍💼 ADMIN FLOW:**

1. **Login** → Admin logs in with `admin@greenify.com` / `admin123`
2. **Admin Dashboard** → Sees:
   - **Total Users** who submitted
   - **Total Reports** count
   - **Total CO₂ Tracked** across all users
   - **This Month's Reports**
3. **Reports Table** → Shows ALL user submissions with:
   - User name & email
   - Date & time
   - Total CO₂
   - Breakdown badges (🚗⚡🍽️🗑️)
4. **View Details** → Click to see complete report with all data
5. **Search** → Search by name or email
6. **Export** → Download CSV with all data

---

## 📂 **Complete File Structure:**
```
greenify/
├── index.html              ← Landing page
├── login.html              ← Login (works without Firebase)
├── signup.html             ← Signup (works without Firebase)
├── dashboard.html          ← New guided wizard dashboard
├── admin.html              ← Admin dashboard to view all reports
├── styles.css              ← Keep your existing one
├── auth.css                ← Keep your existing one
├── config.js               ← Update with emission factors
├── dashboard-wizard.js     ← NEW! Wizard calculator
└── admin-viewer.js         ← NEW! Admin view all reports
```

---

## 🧪 **Test Everything:**

### **Test User Flow:**
```
1. Login as: user@greenify.com / user123
2. Click "Start New Calculation"
3. Fill all 4 steps
4. Click "Generate Complete Report"
5. Click "Save Report"
6. Go to "My Reports" to see saved report
```

### **Test Admin Flow:**
```
1. Login as: admin@greenify.com / admin123
2. You'll see all submitted reports in table
3. Click "View Details" on any report
4. Click "Export All Data" to download CSV