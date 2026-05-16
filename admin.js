// Admin.js - Admin dashboard functionality

let currentAdmin = null;
let allUsers = [];
let allCalculations = [];
let userGrowthChart, categoryDistChart, activityChart, detailedTimelineChart;

// Auth state observer
auth.onAuthStateChanged(async (user) => {
    if (user) {
        // Check if user is admin
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (userDoc.exists && userDoc.data().isAdmin) {
            currentAdmin = user;
            await loadAdminData();
            initializeAdmin();
        } else {
            utils.showToast('Unauthorized access', 'error');
            window.location.href = 'dashboard.html';
        }
    } else {
        window.location.href = 'login.html';
    }
});

// Load all admin data
async function loadAdminData() {
    utils.showLoader(true);
    
    try {
        // Load users
        const usersSnapshot = await db.collection('users').get();
        allUsers = usersSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        // Load all calculations
        const calcsSnapshot = await db.collection('calculations').orderBy('createdAt', 'desc').get();
        allCalculations = calcsSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        // Set admin name
        const adminData = allUsers.find(u => u.id === currentAdmin.uid);
        if (adminData) {
            document.getElementById('adminName').textContent = adminData.name.split(' ')[0];
        }
        
        updateAdminStats();
        renderAdminCharts();
        renderRecentActivity();
        
    } catch (error) {
        console.error('Error loading admin data:', error);
        utils.showToast('Error loading data', 'error');
    } finally {
        utils.showLoader(false);
    }
}

// Initialize admin
function initializeAdmin() {
    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            if (!item.href || item.href.includes('#')) {
                const section = item.dataset.section;
                if (section) switchSection(section);
            }
        });
    });
    
    // Refresh button
    document.getElementById('refreshData').addEventListener('click', loadAdminData);
    
    // Export report
    document.getElementById('exportReport').addEventListener('click', exportMainReport);
    
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', logout);
    
    // User search and filter
    const userSearch = document.getElementById('userSearch');
    const roleFilter = document.getElementById('roleFilter');
    
    if (userSearch) userSearch.addEventListener('input', filterUsers);
    if (roleFilter) roleFilter.addEventListener('change', filterUsers);
    
    // Submission filters
    const categoryFilter = document.getElementById('categoryFilter');
    const dateFilter = document.getElementById('dateFilter');
    
    if (categoryFilter) categoryFilter.addEventListener('change', filterSubmissions);
    if (dateFilter) dateFilter.addEventListener('change', filterSubmissions);
    
    // Analytics timeframe
    const analyticsTimeframe = document.getElementById('analyticsTimeframe');
    if (analyticsTimeframe) {
        analyticsTimeframe.addEventListener('change', updateAnalytics);
    }
}

// Switch sections
function switchSection(section) {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    
    const navItem = document.querySelector(`[data-section="${section}"]`);
    if (navItem) navItem.classList.add('active');
    
    document.querySelectorAll('.content-section').forEach(sec => {
        sec.classList.remove('active');
    });
    
    const contentSection = document.getElementById(`${section}-section`);
    if (contentSection) contentSection.classList.add('active');
    
    // Load section-specific data
    if (section === 'users') renderUsers();
    if (section === 'submissions') renderSubmissions();
    if (section === 'analytics') updateAnalytics();
}

// Update admin stats
function updateAdminStats() {
    document.getElementById('totalUsers').textContent = allUsers.length;
    document.getElementById('totalSubmissions').textContent = allCalculations.length;
    
    const totalCarbon = allCalculations.reduce((sum, calc) => sum + (calc.amount || 0), 0);
    document.getElementById('totalCarbon').textContent = `${utils.formatNumber(totalCarbon)} kg`;
    
    const currentMonth = utils.getCurrentMonth();
    const monthlySubmissions = allCalculations.filter(calc => calc.month === currentMonth).length;
    document.getElementById('monthlySubmissions').textContent = monthlySubmissions;
}

// Render admin charts
function renderAdminCharts() {
    renderUserGrowthChart();
    renderCategoryDistChart();
    renderActivityChart();
}

// User growth chart
function renderUserGrowthChart() {
    const ctx = document.getElementById('userGrowthChart');
    if (!ctx) return;
    
    // Group users by month
    const monthlyUsers = {};
    allUsers.forEach(user => {
        if (user.createdAt) {
            const date = user.createdAt.toDate();
            const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            monthlyUsers[month] = (monthlyUsers[month] || 0) + 1;
        }
    });
    
    const months = Object.keys(monthlyUsers).sort().slice(-6);
    const values = months.map(m => monthlyUsers[m] || 0);
    
    if (userGrowthChart) userGrowthChart.destroy();
    
    userGrowthChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: months.map(m => {
                const [year, month] = m.split('-');
                return new Date(year, month - 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
            }),
            datasets: [{
                label: 'New Users',
                data: values,
                backgroundColor: 'rgba(45, 80, 22, 0.8)',
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { 
                    beginAtZero: true,
                    ticks: { stepSize: 1 }
                }
            }
        }
    });
}

// Category distribution chart
function renderCategoryDistChart() {
    const ctx = document.getElementById('categoryDistChart');
    if (!ctx) return;
    
    const categoryData = {
        transportation: 0,
        energy: 0,
        food: 0,
        waste: 0
    };
    
    allCalculations.forEach(calc => {
        if (calc.category && categoryData[calc.category] !== undefined) {
            categoryData[calc.category]++;
        }
    });
    
    if (categoryDistChart) categoryDistChart.destroy();
    
    categoryDistChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Transportation', 'Energy', 'Food', 'Waste'],
            datasets: [{
                data: [
                    categoryData.transportation,
                    categoryData.energy,
                    categoryData.food,
                    categoryData.waste
                ],
                backgroundColor: [
                    '#2D5016',
                    '#4A7C2C',
                    '#8B4513',
                    '#F4A460'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });
}

// Activity chart
function renderActivityChart() {
    const ctx = document.getElementById('activityChart');
    if (!ctx) return;
    
    // Group submissions by day of week
    const dayData = [0, 0, 0, 0, 0, 0, 0];
    allCalculations.forEach(calc => {
        if (calc.createdAt) {
            const day = calc.createdAt.toDate().getDay();
            dayData[day]++;
        }
    });
    
    if (activityChart) activityChart.destroy();
    
    activityChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
            datasets: [{
                label: 'Submissions',
                data: dayData,
                backgroundColor: 'rgba(74, 124, 44, 0.8)',
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { beginAtZero: true }
            }
        }
    });
}

// Render recent activity
function renderRecentActivity() {
    const container = document.getElementById('recentActivity');
    
    const recentCalcs = allCalculations.slice(0, 10);
    
    if (recentCalcs.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No recent activity</p></div>';
        return;
    }
    
    container.innerHTML = recentCalcs.map(calc => {
        const user = allUsers.find(u => u.id === calc.userId);
        return `
            <div class="activity-item">
                <div class="activity-icon">${getCategoryIcon(calc.category)}</div>
                <div class="activity-details">
                    <div class="activity-title">${user?.name || 'Unknown User'} - ${calc.category}</div>
                    <div class="activity-meta">${utils.formatDate(calc.createdAt?.toDate())}</div>
                </div>
                <div class="activity-value">${utils.formatNumber(Math.abs(calc.amount))} kg CO₂</div>
            </div>
        `;
    }).join('');
}

// Render users table
function renderUsers(filteredUsers = null) {
    const container = document.getElementById('usersTable');
    const users = filteredUsers || allUsers;
    
    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Total Carbon</th>
                    <th>Submissions</th>
                    <th>Joined</th>
                    <th>Status</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                ${users.map(user => {
                    const userCalcs = allCalculations.filter(c => c.userId === user.id);
                    const totalCarbon = userCalcs.reduce((sum, c) => sum + (c.amount || 0), 0);
                    const isActive = userCalcs.some(c => {
                        const calcDate = c.createdAt?.toDate();
                        const daysSince = (Date.now() - calcDate) / (1000 * 60 * 60 * 24);
                        return daysSince <= 30;
                    });
                    
                    return `
                        <tr>
                            <td>
                                <div class="user-cell">
                                    <div class="user-cell-avatar">👤</div>
                                    <div class="user-cell-info">
                                        <div class="user-cell-name">${user.name}</div>
                                        <div class="user-cell-email">${user.email}</div>
                                    </div>
                                </div>
                            </td>
                            <td><span class="role-badge">${user.role || 'user'}</span></td>
                            <td>${utils.formatNumber(totalCarbon)} kg</td>
                            <td>${userCalcs.length}</td>
                            <td>${utils.formatDate(user.createdAt?.toDate())}</td>
                            <td>
                                <span class="status-badge ${isActive ? 'active' : 'inactive'}">
                                    ${isActive ? 'Active' : 'Inactive'}
                                </span>
                            </td>
                            <td>
                                <button class="action-btn" onclick="viewUserDetails('${user.id}')">
                                    View Details
                                </button>
                            </td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;
}

// Filter users
function filterUsers() {
    const searchTerm = document.getElementById('userSearch').value.toLowerCase();
    const roleFilter = document.getElementById('roleFilter').value;
    
    let filtered = allUsers;
    
    if (searchTerm) {
        filtered = filtered.filter(user => 
            user.name.toLowerCase().includes(searchTerm) ||
            user.email.toLowerCase().includes(searchTerm)
        );
    }
    
    if (roleFilter) {
        filtered = filtered.filter(user => user.role === roleFilter);
    }
    
    renderUsers(filtered);
}

// Render submissions
function renderSubmissions(filteredSubmissions = null) {
    const container = document.getElementById('submissionsTable');
    const submissions = filteredSubmissions || allCalculations;
    
    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>User</th>
                    <th>Category</th>
                    <th>Type</th>
                    <th>Emissions</th>
                </tr>
            </thead>
            <tbody>
                ${submissions.slice(0, 50).map(calc => {
                    const user = allUsers.find(u => u.id === calc.userId);
                    return `
                        <tr>
                            <td>${utils.formatDate(calc.createdAt?.toDate())}</td>
                            <td>${user?.name || 'Unknown'}</td>
                            <td><span class="category-badge">${calc.category}</span></td>
                            <td>${calc.type}</td>
                            <td>
                                <span class="emission-value ${calc.amount < 0 ? 'negative' : ''}">
                                    ${calc.amount < 0 ? '-' : ''}${utils.formatNumber(Math.abs(calc.amount))} kg CO₂
                                </span>
                            </td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;
}

// Filter submissions
function filterSubmissions() {
    const categoryFilter = document.getElementById('categoryFilter').value;
    const dateFilter = document.getElementById('dateFilter').value;
    
    let filtered = allCalculations;
    
    if (categoryFilter) {
        filtered = filtered.filter(calc => calc.category === categoryFilter);
    }
    
    if (dateFilter) {
        const filterDate = new Date(dateFilter);
        filtered = filtered.filter(calc => {
            const calcDate = calc.createdAt?.toDate();
            return calcDate && calcDate.toDateString() === filterDate.toDateString();
        });
    }
    
    renderSubmissions(filtered);
}

// Update analytics
function updateAnalytics() {
    // Calculate metrics
    const totalUsers = allUsers.length;
    const activeUsers = allUsers.filter(user => {
        const userCalcs = allCalculations.filter(c => c.userId === user.id);
        return userCalcs.some(c => {
            const calcDate = c.createdAt?.toDate();
            const daysSince = (Date.now() - calcDate) / (1000 * 60 * 60 * 24);
            return daysSince <= 30;
        });
    }).length;
    
    const avgSubmissions = totalUsers > 0 ? allCalculations.length / totalUsers : 0;
    
    const totalCarbon = allCalculations.reduce((sum, calc) => sum + (calc.amount || 0), 0);
    const avgFootprint = totalUsers > 0 ? totalCarbon / totalUsers : 0;
    
    // Find top category
    const categoryTotals = {};
    allCalculations.forEach(calc => {
        categoryTotals[calc.category] = (categoryTotals[calc.category] || 0) + Math.abs(calc.amount || 0);
    });
    const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
    
    // Update metrics
    document.getElementById('avgSubmissions').textContent = utils.formatNumber(avgSubmissions, 1);
    document.getElementById('activeUsers').textContent = activeUsers;
    document.getElementById('avgFootprint').textContent = `${utils.formatNumber(avgFootprint)} kg`;
    document.getElementById('topCategory').textContent = topCategory.charAt(0).toUpperCase() + topCategory.slice(1);
    
    // Placeholder rates
    document.getElementById('completionRate').textContent = '87%';
    document.getElementById('retentionRate').textContent = '72%';
    
    renderDetailedTimeline();
}

// Detailed timeline chart
function renderDetailedTimeline() {
    const ctx = document.getElementById('detailedTimeline');
    if (!ctx) return;
    
    // Group by month
    const monthlyData = {};
    allCalculations.forEach(calc => {
        if (calc.createdAt) {
            const date = calc.createdAt.toDate();
            const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            monthlyData[month] = (monthlyData[month] || 0) + (calc.amount || 0);
        }
    });
    
    const months = Object.keys(monthlyData).sort().slice(-12);
    const values = months.map(m => monthlyData[m] || 0);
    
    if (detailedTimelineChart) detailedTimelineChart.destroy();
    
    detailedTimelineChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: months.map(m => {
                const [year, month] = m.split('-');
                return new Date(year, month - 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
            }),
            datasets: [{
                label: 'Total Carbon (kg CO₂)',
                data: values,
                borderColor: '#2D5016',
                backgroundColor: 'rgba(45, 80, 22, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: true }
            },
            scales: {
                y: { beginAtZero: true }
            }
        }
    });
}

// Export functions
function exportMainReport() {
    const csv = generateReportCSV();
    downloadCSV(csv, 'greenify-admin-report.csv');
    utils.showToast('Report exported successfully!', 'success');
}

function exportUserReport() {
    const csv = [
        ['Name', 'Email', 'Role', 'Total Carbon (kg)', 'Submissions', 'Joined'].join(','),
        ...allUsers.map(user => {
            const userCalcs = allCalculations.filter(c => c.userId === user.id);
            const totalCarbon = userCalcs.reduce((sum, c) => sum + (c.amount || 0), 0);
            return [
                user.name,
                user.email,
                user.role || 'user',
                utils.formatNumber(totalCarbon),
                userCalcs.length,
                utils.formatDate(user.createdAt?.toDate())
            ].join(',');
        })
    ].join('\n');
    
    downloadCSV(csv, 'greenify-users-report.csv');
    utils.showToast('User report exported!', 'success');
}

function exportCarbonReport() {
    const csv = [
        ['Category', 'Total Submissions', 'Total Emissions (kg CO₂)', 'Average (kg CO₂)'].join(','),
        ...['transportation', 'energy', 'food', 'waste'].map(category => {
            const categoryCalcs = allCalculations.filter(c => c.category === category);
            const total = categoryCalcs.reduce((sum, c) => sum + (c.amount || 0), 0);
            const avg = categoryCalcs.length > 0 ? total / categoryCalcs.length : 0;
            return [
                category.charAt(0).toUpperCase() + category.slice(1),
                categoryCalcs.length,
                utils.formatNumber(total),
                utils.formatNumber(avg)
            ].join(',');
        })
    ].join('\n');
    
    downloadCSV(csv, 'greenify-carbon-report.csv');
    utils.showToast('Carbon report exported!', 'success');
}

function exportMetricsReport() {
    const activeUsers = allUsers.filter(user => {
        const userCalcs = allCalculations.filter(c => c.userId === user.id);
        return userCalcs.some(c => {
            const calcDate = c.createdAt?.toDate();
            const daysSince = (Date.now() - calcDate) / (1000 * 60 * 60 * 24);
            return daysSince <= 30;
        });
    }).length;
    
    const csv = [
        ['Metric', 'Value'].join(','),
        ['Total Users', allUsers.length].join(','),
        ['Active Users', activeUsers].join(','),
        ['Total Submissions', allCalculations.length].join(','),
        ['Avg Submissions per User', utils.formatNumber(allCalculations.length / allUsers.length, 1)].join(','),
        ['Total Carbon Tracked', `${utils.formatNumber(allCalculations.reduce((sum, c) => sum + (c.amount || 0), 0))} kg`].join(',')
    ].join('\n');
    
    downloadCSV(csv, 'greenify-metrics-report.csv');
    utils.showToast('Metrics report exported!', 'success');
}

function exportLeaderboard() {
    const leaderboard = allUsers.map(user => {
        const userCalcs = allCalculations.filter(c => c.userId === user.id);
        const totalCarbon = userCalcs.reduce((sum, c) => sum + (c.amount || 0), 0);
        return { ...user, totalCarbon, submissions: userCalcs.length };
    }).sort((a, b) => a.totalCarbon - b.totalCarbon);
    
    const csv = [
        ['Rank', 'Name', 'Total Carbon (kg)', 'Submissions'].join(','),
        ...leaderboard.map((user, index) => [
            index + 1,
            user.name,
            utils.formatNumber(user.totalCarbon),
            user.submissions
        ].join(','))
    ].join('\n');
    
    downloadCSV(csv, 'greenify-leaderboard.csv');
    utils.showToast('Leaderboard exported!', 'success');
}

// Helper functions
function generateReportCSV() {
    return [
        ['Greenify Platform Report - ' + new Date().toLocaleDateString()],
        [''],
        ['Summary Statistics'],
        ['Total Users', allUsers.length],
        ['Total Submissions', allCalculations.length],
        ['Total Carbon Tracked', `${utils.formatNumber(allCalculations.reduce((sum, c) => sum + (c.amount || 0), 0))} kg`],
        [''],
        ['Category Breakdown'],
        ['Category', 'Submissions', 'Total (kg CO₂)'],
        ...['transportation', 'energy', 'food', 'waste'].map(cat => {
            const catCalcs = allCalculations.filter(c => c.category === cat);
            return [
                cat.charAt(0).toUpperCase() + cat.slice(1),
                catCalcs.length,
                utils.formatNumber(catCalcs.reduce((sum, c) => sum + (c.amount || 0), 0))
            ];
        })
    ].map(row => Array.isArray(row) ? row.join(',') : row).join('\n');
}

function downloadCSV(csv, filename) {
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
}

function viewUserDetails(userId) {
    const user = allUsers.find(u => u.id === userId);
    const userCalcs = allCalculations.filter(c => c.userId === userId);
    
    alert(`User: ${user.name}\nEmail: ${user.email}\nTotal Submissions: ${userCalcs.length}\nTotal Carbon: ${utils.formatNumber(userCalcs.reduce((sum, c) => sum + (c.amount || 0), 0))} kg CO₂`);
}

function getCategoryIcon(category) {
    const icons = {
        transportation: '🚗',
        energy: '⚡',
        food: '🍽️',
        waste: '🗑️'
    };
    return icons[category] || '📊';
}

async function logout() {
    try {
        await auth.signOut();
        window.location.href = 'login.html';
    } catch (error) {
        console.error('Logout error:', error);
    }
}

// Make functions available globally
window.exportUserReport = exportUserReport;
window.exportCarbonReport = exportCarbonReport;
window.exportMetricsReport = exportMetricsReport;
window.exportLeaderboard = exportLeaderboard;
window.viewUserDetails = viewUserDetails;