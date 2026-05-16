// ============================================================
// dashboard-wizard.js - Guided Calculator + AI Insights + Profile
// ============================================================

let currentUser = null;
let currentStep = 1;
let wizardData = {
    transportation: null,
    energy: null,
    food: null,
    waste: null
};
let allReports = [];
let aiInsightsLoading = false;

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    const session = localStorage.getItem('gfy_session');
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    currentUser = JSON.parse(session);

    document.getElementById('userName').textContent = currentUser.name.split(' ')[0];
    document.getElementById('userRole').textContent = currentUser.role || 'Member';
    document.getElementById('welcomeName').textContent = currentUser.name.split(' ')[0];

    loadReports();
    updateHomeStats();
    setupCalculators();
    populateProfile();
});

// ============================================================
// LOAD / SAVE REPORTS
// ============================================================
function loadReports() {
    const key = 'gfy_reports_' + currentUser.email;
    const raw = localStorage.getItem(key);
    allReports = raw ? JSON.parse(raw) : [];
}

function saveReports() {
    const key = 'gfy_reports_' + currentUser.email;
    localStorage.setItem(key, JSON.stringify(allReports));
}

// ============================================================
// HOME STATS
// ============================================================
function updateHomeStats() {
    const totalEl   = document.getElementById('totalReports');
    const avgEl     = document.getElementById('avgFootprint');
    const badgesEl  = document.getElementById('userBadges');
    const trendEl   = document.getElementById('trendValue');

    if (totalEl) totalEl.textContent = allReports.length;

    if (allReports.length > 0) {
        const avg = allReports.reduce((s, r) => s + r.total, 0) / allReports.length;
        if (avgEl) avgEl.textContent = `${utils.formatNumber(avg)} kg`;

        // Trend: compare latest vs previous
        if (allReports.length >= 2 && trendEl) {
            const diff = allReports[0].total - allReports[1].total;
            const pct  = Math.abs((diff / allReports[1].total) * 100).toFixed(1);
            trendEl.textContent = diff < 0 ? `↓ ${pct}% vs last` : `↑ ${pct}% vs last`;
            trendEl.style.color = diff < 0 ? '#4A7C2C' : '#D9534F';
        }
    } else {
        if (avgEl) avgEl.textContent = '0 kg';
    }

    if (badgesEl) badgesEl.textContent = Math.floor(allReports.length / 2);
}

// ============================================================
// SECTION NAVIGATION
// ============================================================
function showSection(section) {
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    const activeNav = document.querySelector(`.nav-item[onclick*="${section}"]`);
    if (activeNav) activeNav.classList.add('active');

    document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));
    const activeSection = document.getElementById(`${section}-section`);
    if (activeSection) activeSection.classList.add('active');

    if (section === 'history')  renderHistory();
    if (section === 'insights') renderSavedInsights();
    if (section === 'profile')  populateProfile();
}

// ============================================================
// START CALCULATION
// ============================================================
function startCalculation() {
    currentStep = 1;
    wizardData = { transportation: null, energy: null, food: null, waste: null };

    document.querySelectorAll('.wizard-step input').forEach(i => i.value = '');
    document.querySelectorAll('.wizard-step select').forEach(s => s.selectedIndex = 0);
    document.querySelectorAll('.preview-value').forEach(el => el.textContent = '0 kg CO₂');

    showSection('calculator');
    showStep(1);
    updateProgress();
}

function startNewCalculation() { startCalculation(); }

// ============================================================
// WIZARD NAVIGATION
// ============================================================
function showStep(step) {
    document.querySelectorAll('.wizard-step').forEach(s => s.style.display = 'none');
    const stepEl = document.getElementById(`step-${step}`);
    if (stepEl) stepEl.style.display = 'block';
    currentStep = step;
}

function nextStep(step) {
    if (currentStep === 1) wizardData.transportation = calculateTransportation();
    else if (currentStep === 2) wizardData.energy     = calculateEnergy();
    else if (currentStep === 3) wizardData.food        = calculateFood();
    else if (currentStep === 4) wizardData.waste       = calculateWaste();

    const key = ['transportation','energy','food','waste'][currentStep - 1];
    if (!wizardData[key] || wizardData[key].amount === 0) {
        toast('⚠️ Please enter values before proceeding', 'warning');
        return;
    }

    showStep(step);
    updateProgress();
}

function prevStep(step) {
    showStep(step);
    updateProgress();
}

function updateProgress() {
    const bar = document.getElementById('wizardProgress');
    if (bar) bar.style.width = `${(currentStep / 4) * 100}%`;
}

// ============================================================
// SETUP REAL-TIME CALCULATORS
// ============================================================
function setupCalculators() {
    ['trans-type','trans-distance','trans-frequency'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', () => {
            const r = calculateTransportation();
            const p = document.getElementById('trans-preview');
            if (p) p.textContent = `${utils.formatNumber(r.amount)} kg CO₂`;
        });
    });

    ['energy-type','energy-amount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', () => {
            const r = calculateEnergy();
            const p = document.getElementById('energy-preview');
            if (p) p.textContent = `${utils.formatNumber(r.amount)} kg CO₂`;
        });
    });

    ['food-type','food-amount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', () => {
            const r = calculateFood();
            const p = document.getElementById('food-preview');
            if (p) p.textContent = `${utils.formatNumber(r.amount)} kg CO₂`;
        });
    });

    ['waste-type','waste-amount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', () => {
            const r = calculateWaste();
            const p = document.getElementById('waste-preview');
            if (p) p.textContent = `${utils.formatNumber(Math.abs(r.amount))} kg CO₂`;
        });
    });
}

// ============================================================
// CALCULATIONS
// ============================================================
function calculateTransportation() {
    const type      = document.getElementById('trans-type').value;
    const distance  = parseFloat(document.getElementById('trans-distance').value) || 0;
    const frequency = document.getElementById('trans-frequency').value;
    let multiplier  = frequency === 'daily' ? 30 : frequency === 'weekly' ? 4 : 1;
    const emission  = EMISSION_FACTORS.transportation[type] * distance * multiplier;
    return { category:'Transportation', type: type.replace(/_/g,' ').replace(/\b\w/g, l=>l.toUpperCase()), distance, frequency, amount: emission };
}

function calculateEnergy() {
    const type     = document.getElementById('energy-type').value;
    const amount   = parseFloat(document.getElementById('energy-amount').value) || 0;
    const emission = EMISSION_FACTORS.energy[type] * amount;
    return { category:'Energy', type: type.replace(/_/g,' ').replace(/\b\w/g, l=>l.toUpperCase()), consumption: amount, amount: emission };
}

function calculateFood() {
    const type     = document.getElementById('food-type').value;
    const amount   = parseFloat(document.getElementById('food-amount').value) || 0;
    const emission = EMISSION_FACTORS.food[type] * amount * 4;
    return { category:'Food', type: type.charAt(0).toUpperCase()+type.slice(1), weeklyAmount: amount, amount: emission };
}

function calculateWaste() {
    const type     = document.getElementById('waste-type').value;
    const amount   = parseFloat(document.getElementById('waste-amount').value) || 0;
    const emission = EMISSION_FACTORS.waste[type] * amount * 4;
    return { category:'Waste', type: type.charAt(0).toUpperCase()+type.slice(1), weeklyAmount: amount, amount: emission };
}

// ============================================================
// GENERATE REPORT
// ============================================================
function generateReport() {
    wizardData.waste = calculateWaste();

    if (!wizardData.transportation || !wizardData.energy || !wizardData.food || !wizardData.waste) {
        toast('⚠️ Please complete all steps', 'warning');
        return;
    }

    const total = wizardData.transportation.amount + wizardData.energy.amount +
                  wizardData.food.amount + wizardData.waste.amount;

    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

    setEl('reportDate', `Generated on: ${new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}`);
    setEl('reportTotal', `${utils.formatNumber(total)} kg CO₂`);

    setEl('reportTrans',     `${utils.formatNumber(wizardData.transportation.amount)} kg`);
    setEl('reportTransDesc', `${wizardData.transportation.type} · ${wizardData.transportation.distance} km ${wizardData.transportation.frequency}`);

    setEl('reportEnergy',     `${utils.formatNumber(wizardData.energy.amount)} kg`);
    setEl('reportEnergyDesc', `${wizardData.energy.type} · ${wizardData.energy.consumption} kWh/month`);

    setEl('reportFood',     `${utils.formatNumber(wizardData.food.amount)} kg`);
    setEl('reportFoodDesc', `${wizardData.food.type} · ${wizardData.food.weeklyAmount} kg/week`);

    setEl('reportWaste',     `${utils.formatNumber(Math.abs(wizardData.waste.amount))} kg`);
    setEl('reportWasteDesc', `${wizardData.waste.type} · ${wizardData.waste.weeklyAmount} kg/week`);

    // Rating badge
    const rating = total < 100 ? '🌟 Excellent' : total < 300 ? '👍 Good' : total < 600 ? '⚠️ Average' : '🔴 High';
    setEl('reportRating', rating);

    showSection('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================
// SAVE REPORT + TRIGGER REAL AI INSIGHTS
// ============================================================
function saveReport() {
    const total = wizardData.transportation.amount + wizardData.energy.amount +
                  wizardData.food.amount + wizardData.waste.amount;

    const report = {
        id:        Date.now().toString(),
        userId:    currentUser.email,
        userName:  currentUser.name,
        createdAt: new Date().toISOString(),
        total,
        breakdown: {
            transportation: wizardData.transportation,
            energy:         wizardData.energy,
            food:           wizardData.food,
            waste:          wizardData.waste
        }
    };

    allReports.unshift(report);
    saveReports();
    saveToGlobalStorage(report);
    updateHomeStats();

    toast('✅ Report saved! Generating AI insights...', 'success');

    // After short delay, switch to insights and call real AI
    setTimeout(() => {
        showSection('insights');
        generateRealAIInsights(report);
    }, 1000);
}

// ============================================================
// SAVE TO GLOBAL STORAGE (admin access)
// ============================================================
function saveToGlobalStorage(report) {
    const key  = 'gfy_all_reports';
    const raw  = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    list.unshift(report);
    if (list.length > 1000) list.length = 1000;
    localStorage.setItem(key, JSON.stringify(list));
}

// ============================================================
// REAL AI INSIGHTS — Claude API
// ============================================================
async function generateRealAIInsights(report) {
    if (aiInsightsLoading) return;
    aiInsightsLoading = true;

    const container = document.getElementById('insightsContent');
    if (!container) return;

    // Show animated loading state
    container.innerHTML = `
        <div class="ai-loading">
            <div class="ai-loading-icon">🤖</div>
            <div class="ai-loading-title">Claude AI is analysing your footprint...</div>
            <div class="ai-loading-steps">
                <div class="ai-step" id="step-a">📊 Reading your carbon data</div>
                <div class="ai-step" id="step-b">🧠 Generating personalised insights</div>
                <div class="ai-step" id="step-c">🌱 Crafting eco-recommendations</div>
            </div>
        </div>`;

    // Animate loading steps
    setTimeout(() => { const el = document.getElementById('step-a'); if(el) el.classList.add('active'); }, 300);
    setTimeout(() => { const el = document.getElementById('step-b'); if(el) el.classList.add('active'); }, 1200);
    setTimeout(() => { const el = document.getElementById('step-c'); if(el) el.classList.add('active'); }, 2400);

    const prompt = `You are an expert environmental consultant AI for Greenify, a carbon footprint tracking app. 
Analyse this user's monthly carbon footprint report and provide detailed, personalised, actionable insights.

USER PROFILE:
- Name: ${currentUser.name}
- Role: ${currentUser.role || 'General User'}

CARBON FOOTPRINT BREAKDOWN (monthly):
- Transportation: ${utils.formatNumber(report.breakdown.transportation.amount)} kg CO₂
  (${report.breakdown.transportation.type}, ${report.breakdown.transportation.distance} km ${report.breakdown.transportation.frequency})
- Energy: ${utils.formatNumber(report.breakdown.energy.amount)} kg CO₂
  (${report.breakdown.energy.type}, ${report.breakdown.energy.consumption} kWh/month)
- Food: ${utils.formatNumber(report.breakdown.food.amount)} kg CO₂
  (${report.breakdown.food.type}, ${report.breakdown.food.weeklyAmount} kg/week)
- Waste: ${utils.formatNumber(Math.abs(report.breakdown.waste.amount))} kg CO₂
  (${report.breakdown.waste.type}, ${report.breakdown.waste.weeklyAmount} kg/week)
- TOTAL: ${utils.formatNumber(report.total)} kg CO₂/month

Please provide your analysis as a JSON array of exactly 4 insight objects. Each object must have:
- "icon": an emoji
- "title": short title (max 5 words)
- "summary": 2-3 sentence analysis of that aspect
- "tips": array of exactly 3 actionable tip strings
- "impact": one sentence about the potential CO₂ savings

Categories to cover: Overall Summary, Transportation, Energy & Home, Food & Waste.

Return ONLY valid JSON array, no markdown, no extra text.`;

    try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: 'claude-sonnet-4-20250514',
                max_tokens: 1000,
                messages: [{ role: 'user', content: prompt }]
            })
        });

        const data = await response.json();
        const text = data.content?.map(b => b.text || '').join('') || '';

        // Parse JSON from response
        const clean   = text.replace(/```json|```/g, '').trim();
        const insights = JSON.parse(clean);

        // Save to localStorage
        localStorage.setItem('gfy_ai_insights', JSON.stringify({ insights, generatedAt: new Date().toISOString(), reportTotal: report.total }));

        renderAIInsights(insights, report.total);

    } catch (err) {
        console.error('AI Insights error:', err);
        // Fallback to smart local insights if API fails
        renderFallbackInsights(report);
    } finally {
        aiInsightsLoading = false;
    }
}

// ============================================================
// RENDER AI INSIGHTS
// ============================================================
function renderAIInsights(insights, total) {
    const container = document.getElementById('insightsContent');
    if (!container) return;

    const rating = total < 100 ? 'Excellent 🌟' : total < 300 ? 'Good 👍' : total < 600 ? 'Average ⚠️' : 'High 🔴';
    const color  = total < 100 ? '#4A7C2C' : total < 300 ? '#2D5016' : total < 600 ? '#F4A460' : '#D9534F';

    container.innerHTML = `
        <div class="ai-header-banner">
            <div class="ai-banner-left">
                <div class="ai-banner-icon">🤖</div>
                <div>
                    <div class="ai-banner-title">AI-Powered Analysis</div>
                    <div class="ai-banner-sub">Personalised insights generated by Claude AI</div>
                </div>
            </div>
            <div class="ai-rating" style="color:${color};">
                ${rating}
            </div>
        </div>

        <div class="insights-grid">
            ${insights.map(ins => `
                <div class="insight-card">
                    <div class="insight-header">
                        <div class="insight-icon">${ins.icon}</div>
                        <div class="insight-title">${ins.title}</div>
                    </div>
                    <div class="insight-summary">${ins.summary}</div>
                    <div class="insight-tips">
                        <div class="tips-label">💡 Action Plan:</div>
                        <ul>${ins.tips.map(t => `<li>${t}</li>`).join('')}</ul>
                    </div>
                    <div class="insight-impact">
                        <span class="impact-icon">🎯</span> ${ins.impact}
                    </div>
                </div>
            `).join('')}
        </div>

        <div class="insights-actions">
            <button class="btn-primary" onclick="startNewCalculation()">📊 New Calculation</button>
            <button class="btn-secondary-btn" onclick="showSection('history')">📋 View History</button>
        </div>`;
}

// ============================================================
// FALLBACK INSIGHTS (when API unavailable)
// ============================================================
function renderFallbackInsights(report) {
    const container = document.getElementById('insightsContent');
    if (!container) return;

    const total   = report.total;
    const highest = Object.entries({
        Transportation: report.breakdown.transportation.amount,
        Energy:         report.breakdown.energy.amount,
        Food:           report.breakdown.food.amount,
        Waste:          Math.abs(report.breakdown.waste.amount)
    }).sort((a,b) => b[1]-a[1])[0];

    const insights = [
        {
            icon: '📊',
            title: 'Your Monthly Summary',
            summary: `Your total carbon footprint is ${utils.formatNumber(total)} kg CO₂ this month. ${total < 300 ? 'You are performing well compared to the average person.' : 'There is significant room for improvement.'}`,
            tips: ['Log your footprint every month to track progress','Set a 10% reduction target for next month','Compare your categories to see where to focus first'],
            impact: `Reducing by 10% saves ${utils.formatNumber(total * 0.1)} kg CO₂ — equivalent to planting ${Math.ceil(total * 0.1 / 21)} trees.`
        },
        {
            icon: '🚗',
            title: 'Transportation',
            summary: `Transportation contributes ${utils.formatNumber(report.breakdown.transportation.amount)} kg CO₂. ${report.breakdown.transportation.amount > 150 ? 'This is your biggest emission source.' : 'Your transport habits are fairly managed.'}`,
            tips: ['Try carpooling or public transport twice a week','Consider switching to electric or hybrid vehicles','Combine multiple errands into single trips'],
            impact: `Switching to public transport 2 days/week could save 40-60 kg CO₂ monthly.`
        },
        {
            icon: '⚡',
            title: 'Energy & Home',
            summary: `Home energy uses ${utils.formatNumber(report.breakdown.energy.amount)} kg CO₂/month. ${report.breakdown.energy.amount > 100 ? 'Reducing home energy is one of the highest-impact changes you can make.' : 'Keep up your energy-efficient habits!'}`,
            tips: ['Switch all bulbs to LED (75% less energy)','Unplug devices on standby mode','Lower your thermostat by 1°C to save 5-10% on heating'],
            impact: `LED bulbs alone can save 150+ kg CO₂ per year for an average household.`
        },
        {
            icon: '🍽️',
            title: 'Food & Waste',
            summary: `Your food and waste generate ${utils.formatNumber(report.breakdown.food.amount + Math.abs(report.breakdown.waste.amount))} kg CO₂ combined. Diet changes have one of the highest personal climate impacts available.`,
            tips: ['Try one meat-free day per week','Buy local seasonal produce when possible','Compost food waste instead of landfill disposal'],
            impact: `One meat-free day per week saves approximately 54 kg CO₂ per year.`
        }
    ];

    renderAIInsights(insights, total);
}

// ============================================================
// RENDER SAVED INSIGHTS (on revisit)
// ============================================================
function renderSavedInsights() {
    const container = document.getElementById('insightsContent');
    if (!container) return;

    const stored = localStorage.getItem('gfy_ai_insights');
    if (stored) {
        const { insights, reportTotal } = JSON.parse(stored);
        renderAIInsights(insights, reportTotal);
        return;
    }

    container.innerHTML = `
        <div class="empty">
            <div class="empty-icon">🤖</div>
            <p>Complete a calculation to get AI-powered insights personalised for you.</p>
            <button class="btn-primary" onclick="startCalculation()">Start Calculating</button>
        </div>`;
}

// ============================================================
// HISTORY
// ============================================================
function renderHistory() {
    const container = document.getElementById('historyGrid');
    if (!container) return;

    if (allReports.length === 0) {
        container.innerHTML = `
            <div class="empty">
                <div class="empty-icon">📋</div>
                <p>No reports yet. Create your first calculation!</p>
                <button class="btn-primary" onclick="startCalculation()">Start Now</button>
            </div>`;
        return;
    }

    container.innerHTML = allReports.map(report => `
        <div class="history-card">
            <div class="history-info">
                <div class="history-date">📅 ${new Date(report.createdAt).toLocaleDateString('en-US',{weekday:'short',year:'numeric',month:'short',day:'numeric'})}</div>
                <div class="history-total">${utils.formatNumber(report.total)} kg CO₂</div>
                <div class="history-categories">
                    <span class="category-badge">🚗 ${utils.formatNumber(report.breakdown.transportation.amount)} kg</span>
                    <span class="category-badge">⚡ ${utils.formatNumber(report.breakdown.energy.amount)} kg</span>
                    <span class="category-badge">🍽️ ${utils.formatNumber(report.breakdown.food.amount)} kg</span>
                    <span class="category-badge">🗑️ ${utils.formatNumber(Math.abs(report.breakdown.waste.amount))} kg</span>
                </div>
            </div>
            <div class="history-actions">
                <button class="btn-icon" onclick="viewReport('${report.id}')" title="View">👁️</button>
                <button class="btn-icon btn-delete" onclick="deleteReport('${report.id}')" title="Delete">🗑️</button>
            </div>
        </div>`).join('');
}

function viewReport(reportId) {
    const report = allReports.find(r => r.id === reportId);
    if (!report) return;

    // Re-populate wizardData so save works if needed
    wizardData = { ...report.breakdown };

    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('reportDate',  `Generated on: ${new Date(report.createdAt).toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}`);
    setEl('reportTotal', `${utils.formatNumber(report.total)} kg CO₂`);
    setEl('reportTrans',     `${utils.formatNumber(report.breakdown.transportation.amount)} kg`);
    setEl('reportTransDesc', report.breakdown.transportation.type);
    setEl('reportEnergy',     `${utils.formatNumber(report.breakdown.energy.amount)} kg`);
    setEl('reportEnergyDesc', report.breakdown.energy.type);
    setEl('reportFood',     `${utils.formatNumber(report.breakdown.food.amount)} kg`);
    setEl('reportFoodDesc', report.breakdown.food.type);
    setEl('reportWaste',     `${utils.formatNumber(Math.abs(report.breakdown.waste.amount))} kg`);
    setEl('reportWasteDesc', report.breakdown.waste.type);

    const rating = report.total < 100 ? '🌟 Excellent' : report.total < 300 ? '👍 Good' : report.total < 600 ? '⚠️ Average' : '🔴 High';
    setEl('reportRating', rating);

    showSection('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function deleteReport(reportId) {
    if (!confirm('Delete this report?')) return;
    allReports = allReports.filter(r => r.id !== reportId);
    saveReports();
    renderHistory();
    updateHomeStats();
    toast('🗑️ Report deleted', 'success');
}

// ============================================================
// PROFILE
// ============================================================
function populateProfile() {
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

    // Header info
    setEl('profileNameDisplay',  currentUser.name);
    setEl('profileEmailDisplay', currentUser.email);
    setEl('profileRoleDisplay',  currentUser.role || 'Member');
    setEl('profileInitial',      currentUser.name.charAt(0).toUpperCase());

    // Form fields
    setVal('profileName',  currentUser.name);
    setVal('profileEmail', currentUser.email);
    setVal('profileRole',  currentUser.role || '');

    // Stats
    const totalCarbon = allReports.reduce((s,r) => s + r.total, 0);
    const best        = allReports.length > 0 ? Math.min(...allReports.map(r => r.total)) : 0;

    setEl('profileTotalReports', allReports.length);
    setEl('profileTotalCarbon',  `${utils.formatNumber(totalCarbon)} kg`);
    setEl('profileBadges',       Math.floor(allReports.length / 2));
    setEl('profileBestReport',   best > 0 ? `${utils.formatNumber(best)} kg` : '—');

    // Member since
    const joined = localStorage.getItem('gfy_joined_' + currentUser.email);
    if (!joined) localStorage.setItem('gfy_joined_' + currentUser.email, new Date().toISOString());
    const joinDate = new Date(localStorage.getItem('gfy_joined_' + currentUser.email));
    setEl('profileJoined', joinDate.toLocaleDateString('en-US',{year:'numeric',month:'long'}));
}

function saveProfile() {
    const name = document.getElementById('profileName')?.value.trim();
    const role = document.getElementById('profileRole')?.value;

    if (!name) { toast('⚠️ Name cannot be empty', 'warning'); return; }

    currentUser.name = name;
    currentUser.role = role;
    localStorage.setItem('gfy_session', JSON.stringify(currentUser));

    // Update sidebar
    document.getElementById('userName').textContent = name.split(' ')[0];
    document.getElementById('userRole').textContent = role || 'Member';

    populateProfile();
    toast('✅ Profile updated successfully!', 'success');
}

// ============================================================
// LOGOUT
// ============================================================
function logout() {
    localStorage.removeItem('gfy_session');
    window.location.href = 'login.html';
}

// ============================================================
// TOAST
// ============================================================
function toast(msg, type = 'success') {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = `toast ${type} show`;
    setTimeout(() => t.className = 'toast', 3200);
}

// Global exports
window.showSection          = showSection;
window.startCalculation     = startCalculation;
window.startNewCalculation  = startNewCalculation;
window.nextStep             = nextStep;
window.prevStep             = prevStep;
window.generateReport       = generateReport;
window.saveReport           = saveReport;
window.viewReport           = viewReport;
window.deleteReport         = deleteReport;
window.saveProfile          = saveProfile;
window.logout               = logout;