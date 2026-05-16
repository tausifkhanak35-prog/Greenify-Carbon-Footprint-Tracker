// config.js — Greenify Carbon Footprint Tracker

const EMISSION_FACTORS = {
    transportation: {
        car_petrol: 0.192, car_diesel: 0.171, car_electric: 0.047,
        motorcycle: 0.113, bus: 0.089, train: 0.041,
        flight_domestic: 0.255, flight_international: 0.195
    },
    energy: { electricity: 0.527, natural_gas: 0.185, heating_oil: 0.247, coal: 0.354 },
    food: {
        beef: 27.0, lamb: 39.2, pork: 12.1, chicken: 6.9, fish: 6.1,
        dairy: 1.9, eggs: 4.8, vegetables: 2.0, fruits: 1.1, grains: 2.7
    },
    waste: { general: 0.52, recycled: -0.21, composted: -0.14 }
};

const utils = {
    formatDate(date) {
        if (!date) return 'N/A';
        return new Date(date).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
    },
    formatNumber(num, decimals = 2) {
        if (isNaN(num)) return '0.00';
        return Number(num).toFixed(decimals);
    },
    getCurrentMonth() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    },
    showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.classList.add('show'), 100);
        setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 300); }, 3000);
    },
    showLoader(show = true) {
        const loader = document.getElementById('loader');
        if (loader) loader.style.display = show ? 'flex' : 'none';
    }
};

const Store = {
    getSession() { const s = localStorage.getItem('gfy_session'); return s ? JSON.parse(s) : null; },
    setSession(user) { localStorage.setItem('gfy_session', JSON.stringify(user)); },
    clearSession() { localStorage.removeItem('gfy_session'); },
    saveCalc(data) {
        const session = this.getSession();
        const userId = data.userId || (session ? session.email : 'guest');
        const calcs = this.getCalcs(userId);
        calcs.unshift({ ...data, id: Date.now().toString(), createdAt: new Date().toISOString(), month: utils.getCurrentMonth() });
        localStorage.setItem(`gfy_calcs_${userId}`, JSON.stringify(calcs));
    },
    getCalcs(userId) {
        const session = this.getSession();
        const id = userId || (session ? session.email : 'guest');
        const raw = localStorage.getItem(`gfy_calcs_${id}`);
        return raw ? JSON.parse(raw) : [];
    },
    saveInsights(data) { localStorage.setItem('gfy_insights', JSON.stringify(data)); },
    getInsights() { const raw = localStorage.getItem('gfy_insights'); return raw ? JSON.parse(raw) : null; },
    getAllUsers() {
        const base = {
            'user@greenify.com':  { name:'Demo User',  role:'Student', isAdmin:false },
            'admin@greenify.com': { name:'Admin User', role:'Admin',   isAdmin:true  }
        };
        const extra = localStorage.getItem('gfy_users');
        return extra ? { ...base, ...JSON.parse(extra) } : base;
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { EMISSION_FACTORS, utils, Store };
}