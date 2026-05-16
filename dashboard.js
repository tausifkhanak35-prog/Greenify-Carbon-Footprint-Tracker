// ============================================================
// dashboard.js - Complete working version (No Firebase)
// ============================================================

let currentUser = null;
let currentCategory = 'transportation';
let trendChart = null;
let categoryChart = null;
let calculations = [];

// ============================================================
// INIT - Check login session
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    const session = localStorage.getItem('gfy_session');
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    currentUser = JSON.parse(session);

    // Set user info in sidebar
    document.getElementById('userName').textContent = currentUser.name.split(' ')[0];
    document.getElementById('userNameDisplay').textContent = currentUser.name.split(' ')[0];
    document.getElementById('userRole').textContent = currentUser.role || 'Member';

    // Load saved calculations
    loadCalculations();

    // Setup all event listeners
    initializeDashboard();

    // Render overview
    updateDashboardStats();
    renderCharts();
    renderRecentActivity();
});

// ============================================================
// LOAD CALCULATIONS from localStorage
// ============================================================
function loadCalculations() {
    const key = 'gfy_calcs_' + currentUser.email;
    const raw = localStorage.getItem(key);
    calculations = raw ? JSON.parse(raw) : [];
}

// ============================================================
// SAVE CALCULATIONS to localStorage
// ============================================================
function saveCalculations() {
    const key = 'gfy_calcs_' + currentUser.email;
    localStorage.setItem(key, JSON.stringify(calculations));
}

// ============================================================
// INITIALIZE all event listeners
// ============================================================
function initializeDashboard() {
    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            if (section) switchSection(section);
        });
    });

    // Calculator tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            switchCategory(btn.dataset.category);
        });
    });

    // Real-time calculator inputs
    setupCalculatorListeners();

    // Save button
    const saveBtn = document.getElementById('saveCalc');
    if (saveBtn) saveBtn.addEventListener('click', saveCalculation);

    // Reset button
    const resetBtn = document.getElementById('resetCalc');
    if (resetBtn) resetBtn.addEventListener('click', resetCalculator);

    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', logout);

    // Generate insights button
    const insightsBtn = document.getElementById('generateInsights');
    if (insightsBtn) insightsBtn.addEventListener('click', generateAIInsights);

    // Export history button
    const exportBtn = document.getElementById('exportHistory');
    if (exportBtn) exportBtn.addEventListener('click', exportHistory);
}

// ============================================================
// SECTION SWITCHING
// ============================================================
function switchSection(section) {
    // Update nav
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    const activeNav = document.querySelector(`[data-section="${section}"]`);
    if (activeNav) activeNav.classList.add('active');

    // Update sections
    document.querySelectorAll('.content-section').forEach(sec => {
        sec.classList.remove('active');
    });
    const activeSection = document.getElementById(`${section}-section`);
    if (activeSection) activeSection.classList.add('active');

    // Load section data
    if (section === 'history')     renderHistory();
    if (section === 'goals')       renderGoals();
    if (section === 'leaderboard') renderLeaderboard();
    if (section === 'insights')    renderInsights();
}

// ============================================================
// CALCULATOR - Switch category tab
// ============================================================
function switchCategory(category) {
    currentCategory = category;

    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    const activeTab = document.querySelector(`[data-category="${category}"]`);
    if (activeTab) activeTab.classList.add('active');

    document.querySelectorAll('.calc-form').forEach(form => form.classList.remove('active'));
    const activeForm = document.getElementById(`${category}-form`);
    if (activeForm) activeForm.classList.add('active');
}

// ============================================================
// CALCULATOR - Real-time input listeners
// ============================================================
function setupCalculatorListeners() {
    ['trans-type','trans-distance','trans-frequency'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', calculateTransportation);
    });
    ['energy-type','energy-amount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', calculateEnergy);
    });
    ['food-type','food-amount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', calculateFood);
    });
    ['waste-type','waste-amount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', calculateWaste);
    });
}

// ============================================================
// CALCULATE - Transportation
// ============================================================
function calculateTransportation() {
    const type      = document.getElementById('trans-type').value;
    const distance  = parseFloat(document.getElementById('trans-distance').value) || 0;
    const frequency = document.getElementById('trans-frequency').value;

    let multiplier = 1;
    if (frequency === 'daily')   multiplier = 30;
    if (frequency === 'weekly')  multiplier = 4;
    if (frequency === 'monthly') multiplier = 1;
    if (frequency === 'yearly')  multiplier = 1 / 12;

    const emission = EMISSION_FACTORS.transportation[type] * distance * multiplier;

    const resultEl = document.querySelector('#trans-result .result-value');
    if (resultEl) resultEl.textContent = `${utils.formatNumber(emission)} kg CO₂`;

    return { category: 'transportation', type, amount: emission };
}

// ============================================================
// CALCULATE - Energy
// ============================================================
function calculateEnergy() {
    const type   = document.getElementById('energy-type').value;
    const amount = parseFloat(document.getElementById('energy-amount').value) || 0;

    const emission = EMISSION_FACTORS.energy[type] * amount;

    const resultEl = document.querySelector('#energy-result .result-value');
    if (resultEl) resultEl.textContent = `${utils.formatNumber(emission)} kg CO₂`;

    return { category: 'energy', type, amount: emission };
}

// ============================================================
// CALCULATE - Food
// ============================================================
function calculateFood() {
    const type   = document.getElementById('food-type').value;
    const amount = parseFloat(document.getElementById('food-amount').value) || 0;

    const emission = EMISSION_FACTORS.food[type] * amount * 4;

    const resultEl = document.querySelector('#food-result .result-value');
    if (resultEl) resultEl.textContent = `${utils.formatNumber(emission)} kg CO₂`;

    return { category: 'food', type, amount: emission };
}

// ============================================================
// CALCULATE - Waste
// ============================================================
function calculateWaste() {
    const type   = document.getElementById('waste-type').value;
    const amount = parseFloat(document.getElementById('waste-amount').value) || 0;

    const emission = EMISSION_FACTORS.waste[type] * amount * 4;

    const labelEl = document.querySelector('#waste-result .result-label');
    const resultEl = document.querySelector('#waste-result .result-value');
    if (labelEl) labelEl.textContent = emission < 0 ? 'Carbon Saved:' : 'Estimated Impact:';
    if (resultEl) resultEl.textContent = `${utils.formatNumber(Math.abs(emission))} kg CO₂`;

    return { category: 'waste', type, amount: emission };
}

// ============================================================
// SAVE CALCULATION to localStorage
// ============================================================
function saveCalculation() {
    let result;

    if (currentCategory === 'transportation') result = calculateTransportation();
    else if (currentCategory === 'energy')    result = calculateEnergy();
    else if (currentCategory === 'food')      result = calculateFood();
    else if (currentCategory === 'waste')     result = calculateWaste();

    if (!result || result.amount === 0) {
        utils.showToast('⚠️ Please enter a value first!', 'warning');
        return;
    }

    // Build calculation object
    const newCalc = {
        id:        Date.now().toString(),
        userId:    currentUser.email,
        category:  result.category,
        type:      result.type,
        amount:    result.amount,
        month:     utils.getCurrentMonth(),
        createdAt: new Date().toISOString()
    };

    // Add to array and save
    calculations.unshift(newCalc);
    saveCalculations();

    // Show success
    utils.showToast('✅ Calculation saved successfully!', 'success');

    // Update overview
    updateDashboardStats();
    renderCharts();
    renderRecentActivity();

    // Reset form
    resetCalculator();

    // Go to insights after short delay
    setTimeout(() => {
        switchSection('insights');
        generateAIInsights();
    }, 800);
}

// ============================================================
// RESET CALCULATOR
// ============================================================
function resetCalculator() {
    document.querySelectorAll('.calc-form input').forEach(el => {
        if (el.type === 'number') el.value = '';
    });
    document.querySelectorAll('.calc-form select').forEach(el => {
        el.selectedIndex = 0;
    });
    document.querySelectorAll('.result-value').forEach(el => {
        el.textContent = '0 kg CO₂';
    });
}

// ============================================================
// UPDATE DASHBOARD STATS
// ============================================================
function updateDashboardStats() {
    const total = calculations.reduce((sum, c) => sum + (c.amount || 0), 0);
    const month = utils.getCurrentMonth();
    const monthlyTotal = calculations
        .filter(c => c.month === month)
        .reduce((sum, c) => sum + (c.amount || 0), 0);

    const totalEl = document.getElementById('totalCarbon');
    if (totalEl) totalEl.textContent = `${utils.formatNumber(total)} kg CO₂`;

    const monthlyEl = document.getElementById('monthlyCarbon');
    if (monthlyEl) monthlyEl.textContent = `${utils.formatNumber(monthlyTotal)} kg CO₂`;

    // Goal progress (target: keep under 500 kg)
    const goal     = 500;
    const progress = Math.max(0, Math.min(100, ((goal - total) / goal) * 100));
    const goalEl   = document.getElementById('goalProgress');
    const fillEl   = document.getElementById('progressFill');
    if (goalEl) goalEl.textContent = `${Math.round(progress)}%`;
    if (fillEl) fillEl.style.width = `${progress}%`;

    // Badges (1 badge per 3 calculations)
    const badgeCount = Math.floor(calculations.length / 3);
    const badgeEl    = document.getElementById('badgeCount');
    if (badgeEl) badgeEl.textContent = `${badgeCount} Badges`;
}

// ============================================================
// CHARTS
// ============================================================
function renderCharts() {
    renderTrendChart();
    renderCategoryChart();
}

function renderTrendChart() {
    const ctx = document.getElementById('trendChart');
    if (!ctx) return;

    const monthlyData = {};
    calculations.forEach(c => {
        const m = c.month || utils.getCurrentMonth();
        monthlyData[m] = (monthlyData[m] || 0) + (c.amount || 0);
    });

    // Always show last 6 months even if empty
    const months = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
        months.push(key);
    }
    const values = months.map(m => monthlyData[m] || 0);
    const labels = months.map(m => {
        const [y, mo] = m.split('-');
        return new Date(y, mo - 1).toLocaleDateString('en-US', { month: 'short' });
    });

    if (trendChart) trendChart.destroy();
    trendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Carbon (kg CO₂)',
                data: values,
                borderColor: '#2D5016',
                backgroundColor: 'rgba(45,80,22,0.1)',
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#2D5016',
                pointRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true } }
        }
    });
}

function renderCategoryChart() {
    const ctx = document.getElementById('categoryChart');
    if (!ctx) return;

    const catData = { transportation:0, energy:0, food:0, waste:0 };
    calculations.forEach(c => {
        if (catData[c.category] !== undefined) catData[c.category] += Math.abs(c.amount || 0);
    });

    if (categoryChart) categoryChart.destroy();
    categoryChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Transport', 'Energy', 'Food', 'Waste'],
            datasets: [{
                data: [catData.transportation, catData.energy, catData.food, catData.waste],
                backgroundColor: ['#2D5016','#4A7C2C','#8B4513','#F4A460'],
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: { legend: { position: 'bottom' } }
        }
    });
}

// ============================================================
// RECENT ACTIVITY
// ============================================================
function renderRecentActivity() {
    const container = document.getElementById('recentActivity');
    if (!container) return;

    if (calculations.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">📊</span>
                <p>No calculations yet. Start tracking your carbon footprint!</p>
                <button class="btn-primary" onclick="switchSection('calculator')">Calculate Now</button>
            </div>`;
        return;
    }

    container.innerHTML = calculations.slice(0, 5).map(c => `
        <div class="activity-item">
            <div class="activity-icon">${getCategoryIcon(c.category)}</div>
            <div class="activity-details">
                <div class="activity-title">${capitalize(c.category)} - ${c.type}</div>
                <div class="activity-meta">${utils.formatDate(c.createdAt)}</div>
            </div>
            <div class="activity-value">${utils.formatNumber(Math.abs(c.amount))} kg CO₂</div>
        </div>`).join('');
}

// ============================================================
// AI INSIGHTS (Smart local AI - no API key needed)
// ============================================================
function generateAIInsights() {
    if (calculations.length === 0) {
        utils.showToast('⚠️ Add some calculations first!', 'warning');
        return;
    }

    utils.showLoader(true);

    // Analyze data
    const catTotals = { transportation:0, energy:0, food:0, waste:0 };
    calculations.forEach(c => {
        if (catTotals[c.category] !== undefined) catTotals[c.category] += (c.amount || 0);
    });

    const total   = Object.values(catTotals).reduce((a,b) => a+b, 0);
    const highest = Object.entries(catTotals).sort((a,b) => b[1]-a[1])[0];
    const avgMonthly = total / Math.max(1, new Set(calculations.map(c=>c.month)).size);

    // Generate smart insights based on actual data
    const insights = [
        {
            icon: '📊',
            title: 'Your Carbon Summary',
            content: `Your total tracked carbon footprint is ${utils.formatNumber(total)} kg CO₂. Your monthly average is ${utils.formatNumber(avgMonthly)} kg CO₂. ${total < 200 ? '🌟 Excellent! You are well below average.' : total < 500 ? '👍 Good progress! You are on track.' : '⚠️ Your footprint is above average. Focus on reducing your highest category.'}`,
            recommendations: [
                `Your highest emission category is ${capitalize(highest[0])} at ${utils.formatNumber(highest[1])} kg CO₂`,
                'Set a monthly reduction target of 10% to see significant impact',
                'Track your progress weekly to stay motivated',
                `You have logged ${calculations.length} calculations — great tracking habit!`
            ]
        },
        {
            icon: '🚗',
            title: 'Transportation Insights',
            content: `Transportation contributes ${utils.formatNumber(catTotals.transportation)} kg CO₂ to your footprint. ${catTotals.transportation > 100 ? 'This is your highest area — small changes here will have the biggest impact!' : 'Great job keeping transportation emissions manageable!'}`,
            recommendations: [
                catTotals.transportation > 200 ? 'Consider switching to electric vehicle or public transport' : 'Continue your current transport habits',
                'Carpooling can reduce emissions by up to 50%',
                'Cycling for trips under 5 km saves approximately 1.2 kg CO₂ per trip',
                'Working from home 2 days a week can save 400+ kg CO₂ per year'
            ]
        },
        {
            icon: '⚡',
            title: 'Energy Optimization',
            content: `Your energy usage generates ${utils.formatNumber(catTotals.energy)} kg CO₂. ${catTotals.energy > 150 ? 'Reducing home energy use is one of the most impactful changes you can make.' : 'Your energy footprint looks manageable. A few tweaks can make it even better!'}`,
            recommendations: [
                'Switch to LED bulbs — saves 75% energy vs traditional bulbs',
                'Unplug devices on standby — saves up to 10% on electricity bills',
                'Lower thermostat by 1°C to save 5-10% on heating costs',
                'Consider solar panels — average household saves 1.3 tonnes CO₂/year'
            ]
        },
        {
            icon: '🌱',
            title: 'Food & Lifestyle Tips',
            content: `Your food choices generate ${utils.formatNumber(catTotals.food)} kg CO₂. Diet is one of the most impactful personal climate choices you can make. ${catTotals.food > 100 ? 'Reducing meat consumption would have a significant positive impact.' : 'Your food footprint is reasonable — keep making conscious choices!'}`,
            recommendations: [
                'One meat-free day per week saves approx 54 kg CO₂ per year',
                'Buying local seasonal produce reduces food transport emissions',
                'Reducing food waste saves money AND the environment',
                catTotals.waste < 0 ? '♻️ Great job recycling! Keep it up!' : 'Start composting to convert waste into carbon savings'
            ]
        },
        {
            icon: '🏆',
            title: 'Your Eco Achievement Plan',
            content: `Based on your data, here is your personalized 30-day eco challenge to reduce your footprint by 15-20%. You are currently at ${utils.formatNumber(total)} kg CO₂ total. Your goal should be ${utils.formatNumber(total * 0.85)} kg CO₂.`,
            recommendations: [
                `🎯 Week 1: Focus on ${capitalize(highest[0])} — your biggest emission source`,
                '🎯 Week 2: Audit your energy usage at home',
                '🎯 Week 3: Try 3 plant-based meals this week',
                '🎯 Week 4: Calculate again and celebrate your progress!'
            ]
        }
    ];

    // Save to localStorage
    localStorage.setItem('gfy_insights', JSON.stringify(insights));

    setTimeout(() => {
        utils.showLoader(false);
        renderInsights(insights);
        utils.showToast('🤖 AI insights generated!', 'success');
    }, 1200);
}

// ============================================================
// RENDER INSIGHTS
// ============================================================
function renderInsights(insights = null) {
    const container = document.getElementById('insightsContent');
    if (!container) return;

    // Load from storage if not passed
    if (!insights) {
        const stored = localStorage.getItem('gfy_insights');
        if (stored) {
            insights = JSON.parse(stored);
        } else {
            container.innerHTML = `
                <div class="empty-state">
                    <span class="empty-icon">🤖</span>
                    <p>Calculate your carbon footprint to get AI insights!</p>
                    <button class="btn-primary" onclick="switchSection('calculator')">Start Calculating</button>
                </div>`;
            return;
        }
    }

    container.innerHTML = insights.map(ins => `
        <div class="insight-card">
            <div class="insight-header">
                <div class="insight-icon">${ins.icon}</div>
                <div class="insight-title">${ins.title}</div>
            </div>
            <div class="insight-content">${ins.content}</div>
            <div class="insight-recommendations">
                <h4>💡 Recommended Actions:</h4>
                <ul>${ins.recommendations.map(r => `<li>${r}</li>`).join('')}</ul>
            </div>
        </div>`).join('');
}

// ============================================================
// HISTORY
// ============================================================
function renderHistory() {
    const container = document.getElementById('historyTable');
    if (!container) return;

    if (calculations.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">📈</span>
                <p>No history yet. Start calculating!</p>
            </div>`;
        return;
    }

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Type</th>
                    <th>Emissions</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                ${calculations.map(c => `
                    <tr>
                        <td>${utils.formatDate(c.createdAt)}</td>
                        <td><span class="category-badge">${capitalize(c.category)}</span></td>
                        <td>${c.type}</td>
                        <td>${utils.formatNumber(Math.abs(c.amount))} kg CO₂</td>
                        <td>
                            <button onclick="deleteCalc('${c.id}')" style="padding:0.3rem 0.7rem;border:none;background:#ffeeee;color:#cc0000;border-radius:8px;cursor:pointer;font-weight:600;">
                                🗑 Delete
                            </button>
                        </td>
                    </tr>`).join('')}
            </tbody>
        </table>`;
}

function deleteCalc(id) {
    calculations = calculations.filter(c => c.id !== id);
    saveCalculations();
    renderHistory();
    updateDashboardStats();
    renderCharts();
    renderRecentActivity();
    utils.showToast('Entry deleted', 'success');
}

// ============================================================
// GOALS
// ============================================================
function renderGoals() {
    const container = document.getElementById('goalsContent');
    if (!container) return;

    const total    = calculations.reduce((sum,c) => sum + (c.amount||0), 0);
    const target   = 500;
    const progress = Math.max(0, Math.min(100, ((target - total) / target) * 100));
    const saved    = calculations.filter(c => c.amount < 0).reduce((sum,c) => sum + Math.abs(c.amount||0), 0);

    container.innerHTML = `
        <div class="goal-card">
            <div class="goal-header">
                <div class="goal-title">🎯 Monthly Carbon Reduction Goal</div>
                <div class="goal-status">${total < target ? '✅ On Track' : '⚠️ Over Target'}</div>
            </div>
            <div class="goal-progress">
                <div class="goal-progress-text">
                    <span>Progress toward 500 kg limit</span>
                    <span>${Math.round(progress)}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width:${progress}%"></div>
                </div>
            </div>
            <div class="goal-target">Current: ${utils.formatNumber(total)} kg CO₂ / Target: ${target} kg CO₂</div>
        </div>

        <div class="goal-card">
            <div class="goal-header">
                <div class="goal-title">♻️ Carbon Saved Through Green Choices</div>
                <div class="goal-status">Active</div>
            </div>
            <div class="goal-progress">
                <div class="goal-progress-text">
                    <span>Carbon saved by recycling & composting</span>
                    <span>${utils.formatNumber(saved)} kg</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width:${Math.min(100,(saved/50)*100)}%;background:linear-gradient(90deg,#4A7C2C,#FFD700)"></div>
                </div>
            </div>
            <div class="goal-target">Every kg saved counts! Keep recycling and composting.</div>
        </div>

        <div class="goal-card">
            <div class="goal-header">
                <div class="goal-title">📊 Tracking Consistency</div>
                <div class="goal-status">Active</div>
            </div>
            <div class="goal-progress">
                <div class="goal-progress-text">
                    <span>Total calculations logged</span>
                    <span>${calculations.length}</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width:${Math.min(100,(calculations.length/20)*100)}%;background:linear-gradient(90deg,#8B4513,#F4A460)"></div>
                </div>
            </div>
            <div class="goal-target">Goal: Log 20 calculations. ${Math.max(0, 20-calculations.length)} more to go!</div>
        </div>`;
}

// ============================================================
// LEADERBOARD
// ============================================================
function renderLeaderboard() {
    const container = document.getElementById('leaderboardContent');
    if (!container) return;

    // Get all users
    const baseUsers = [
        { name:'Emma Wilson', role:'Student', carbon: 89 },
        { name:'James Carter', role:'Professional', carbon: 124 },
        { name:'Priya Sharma', role:'Homemaker', carbon: 156 },
        { name:'Liu Wei', role:'Student', carbon: 178 },
        { name:'Sofia Garcia', role:'Business Owner', carbon: 201 },
        { name:'Tom Anderson', role:'Professional', carbon: 234 },
        { name:'Aisha Patel', role:'Student', carbon: 267 },
        { name:'Carlos Mendez', role:'Other', carbon: 312 }
    ];

    // Add current user
    const myTotal = calculations.reduce((sum,c) => sum+Math.abs(c.amount||0), 0);
    const allUsers = [
        { name: currentUser.name + ' (You)', role: currentUser.role, carbon: myTotal, isMe: true },
        ...baseUsers
    ].sort((a,b) => a.carbon - b.carbon);

    container.innerHTML = allUsers.map((u, i) => `
        <div class="leaderboard-item" style="${u.isMe ? 'background:rgba(45,80,22,0.05);border-left:4px solid #2D5016;' : ''}">
            <div class="leaderboard-rank">${i===0?'🥇':i===1?'🥈':i===2?'🥉':'#'+(i+1)}</div>
            <div class="leaderboard-avatar">${u.isMe ? '👤' : ['👩','👨','🧑','👩‍💼','👨‍💼'][i%5]}</div>
            <div class="leaderboard-info">
                <div class="leaderboard-name">${u.name}</div>
                <div class="leaderboard-role">${u.role}</div>
            </div>
            <div class="leaderboard-score">
                <div class="leaderboard-value">${utils.formatNumber(u.carbon)}</div>
                <div class="leaderboard-label">kg CO₂</div>
            </div>
        </div>`).join('');
}

// ============================================================
// EXPORT CSV
// ============================================================
function exportHistory() {
    if (calculations.length === 0) {
        utils.showToast('No data to export', 'warning');
        return;
    }

    const csv = [
        ['Date','Category','Type','Emissions (kg CO2)'].join(','),
        ...calculations.map(c => [
            utils.formatDate(c.createdAt),
            c.category,
            c.type,
            utils.formatNumber(Math.abs(c.amount))
        ].join(','))
    ].join('\n');

    const blob = new Blob([csv], { type:'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `greenify-history-${Date.now()}.csv`;
    a.click();

    utils.showToast('✅ History exported!', 'success');
}

// ============================================================
// LOGOUT
// ============================================================
function logout() {
    localStorage.removeItem('gfy_session');
    window.location.href = 'login.html';
}

// ============================================================
// HELPERS
// ============================================================
function getCategoryIcon(cat) {
    return { transportation:'🚗', energy:'⚡', food:'🍽️', waste:'🗑️' }[cat] || '📊';
}

function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Make functions global
window.switchSection  = switchSection;
window.deleteCalc     = deleteCalc;