(() => {
    'use strict';

    // State
    let currentDate = new Date();
    let log = {}; // { 'YYYY-MM-DD': { goal: number, meals: { breakfast: [], lunch: [], dinner: [], snack: [] } } }

    const STORAGE_KEY = 'calorieCounterLog';

    // Elements
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const els = {
        currentDate: $('#currentDate'),
        prevDay: $('#prevDay'),
        nextDay: $('#nextDay'),
        calorieGoal: $('#calorieGoal'),
        calorieGoalDisplay: $('#calorieGoalDisplay'),
        progressFill: $('#progressFill'),
        caloriesConsumed: $('#caloriesConsumed'),
        macroChart: $('#macroChart'),
        totalProtein: $('#totalProtein'),
        totalCarbs: $('#totalCarbs'),
        totalFat: $('#totalFat'),
        foodSearch: $('#foodSearch'),
        searchBtn: $('#searchBtn'),
        searchResults: $('#searchResults'),
        manualForm: $('#manualForm'),
        historyList: $('#historyList'),
    };

    // Helpers
    function dateKey(d) {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function formatDate(d) {
        return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    }

    function save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(log));
    }

    function load() {
        try {
            const data = localStorage.getItem(STORAGE_KEY);
            if (data) log = JSON.parse(data);
        } catch (e) {
            log = {};
        }
    }

    function getDayData(key) {
        if (!log[key]) {
            log[key] = {
                goal: parseInt(els.calorieGoal.value) || 2000,
                meals: { breakfast: [], lunch: [], dinner: [], snack: [] }
            };
        }
        return log[key];
    }

    function getTotals(dayData) {
        let calories = 0, protein = 0, carbs = 0, fat = 0;
        for (const meal of Object.values(dayData.meals)) {
            for (const item of meal) {
                calories += item.calories || 0;
                protein += item.protein || 0;
                carbs += item.carbs || 0;
                fat += item.fat || 0;
            }
        }
        return { calories, protein, carbs, fat };
    }

    // Render
    function render() {
        const key = dateKey(currentDate);
        const dayData = getDayData(key);

        els.currentDate.textContent = formatDate(currentDate);
        els.calorieGoal.value = dayData.goal;
        els.calorieGoalDisplay.textContent = dayData.goal;

        const totals = getTotals(dayData);

        // Progress bar
        els.caloriesConsumed.textContent = Math.round(totals.calories);
        const pct = Math.min((totals.calories / dayData.goal) * 100, 100);
        els.progressFill.style.width = pct + '%';
        els.progressFill.classList.toggle('over', totals.calories > dayData.goal);

        // Macros
        els.totalProtein.textContent = totals.protein.toFixed(1);
        els.totalCarbs.textContent = totals.carbs.toFixed(1);
        els.totalFat.textContent = totals.fat.toFixed(1);
        drawMacroChart(totals.protein, totals.carbs, totals.fat);

        // Meal groups
        for (const mealType of ['breakfast', 'lunch', 'dinner', 'snack']) {
            const group = $(`#meal-${mealType}`);
            const itemsEl = group.querySelector('.meal-items');
            const subtotalEl = group.querySelector('.meal-subtotal');
            const items = dayData.meals[mealType] || [];

            itemsEl.innerHTML = '';
            let mealCals = 0;

            items.forEach((item, idx) => {
                mealCals += item.calories || 0;
                const div = document.createElement('div');
                div.className = 'meal-item';
                div.innerHTML = `
                    <div class="meal-item-info">
                        <div class="meal-item-name">${escapeHtml(item.name)}</div>
                        <div class="meal-item-macros">P: ${item.protein.toFixed(1)}g · C: ${item.carbs.toFixed(1)}g · F: ${item.fat.toFixed(1)}g</div>
                    </div>
                    <div class="meal-item-cals">${Math.round(item.calories)} kcal</div>
                    <button class="meal-item-delete" data-meal="${mealType}" data-idx="${idx}" aria-label="Remove">✕</button>
                `;
                itemsEl.appendChild(div);
            });

            subtotalEl.textContent = Math.round(mealCals) + ' kcal';
        }

        renderHistory();
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // Macro pie chart
    function drawMacroChart(protein, carbs, fat) {
        const canvas = els.macroChart;
        const ctx = canvas.getContext('2d');
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const r = Math.min(cx, cy) - 10;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const total = protein + carbs + fat;
        if (total === 0) {
            // Draw empty circle
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 20;
            ctx.stroke();

            ctx.fillStyle = '#94a3b8';
            ctx.font = '14px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('No data', cx, cy);
            return;
        }

        const slices = [
            { value: protein, color: '#60a5fa' },
            { value: carbs, color: '#f59e0b' },
            { value: fat, color: '#ef4444' },
        ];

        let startAngle = -Math.PI / 2;
        for (const slice of slices) {
            if (slice.value <= 0) continue;
            const sliceAngle = (slice.value / total) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, r, startAngle, startAngle + sliceAngle);
            ctx.closePath();
            ctx.fillStyle = slice.color;
            ctx.fill();
            startAngle += sliceAngle;
        }

        // Inner circle for donut effect
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = '#1e293b';
        ctx.fill();

        // Center text
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(Math.round(total) + 'g', cx, cy);
    }

    // History
    function renderHistory() {
        const keys = Object.keys(log).sort().reverse().slice(0, 14);
        if (keys.length === 0) {
            els.historyList.innerHTML = '<div class="empty-state">No history yet</div>';
            return;
        }

        els.historyList.innerHTML = '';
        for (const key of keys) {
            const dayData = log[key];
            const totals = getTotals(dayData);
            const div = document.createElement('div');
            div.className = 'history-item';
            const over = totals.calories > dayData.goal;
            div.innerHTML = `
                <span class="history-date">${key}</span>
                <span class="history-cals ${over ? 'over' : 'under'}">${Math.round(totals.calories)} / ${dayData.goal} kcal</span>
            `;
            div.style.cursor = 'pointer';
            div.addEventListener('click', () => {
                currentDate = new Date(key + 'T12:00:00');
                render();
            });
            els.historyList.appendChild(div);
        }
    }

    // Search API
    async function searchFoods(query) {
        els.searchResults.innerHTML = '<div class="search-loading">Searching...</div>';

        try {
            const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&json=1&page_size=10`;
            const resp = await fetch(url);
            const data = await resp.json();

            if (!data.products || data.products.length === 0) {
                els.searchResults.innerHTML = '<div class="empty-state">No results found</div>';
                return;
            }

            els.searchResults.innerHTML = '';
            for (const product of data.products) {
                const name = product.product_name || 'Unknown';
                const nutrients = product.nutriments || {};
                const calories = Math.round(nutrients['energy-kcal_100g'] || nutrients['energy-kcal'] || 0);
                const protein = parseFloat(nutrients.proteins_100g || nutrients.proteins || 0);
                const carbs = parseFloat(nutrients.carbohydrates_100g || nutrients.carbohydrates || 0);
                const fat = parseFloat(nutrients.fat_100g || nutrients.fat || 0);

                if (!name || name === 'Unknown') continue;

                const div = document.createElement('div');
                div.className = 'search-item';
                div.innerHTML = `
                    <div class="search-item-info">
                        <div class="search-item-name">${escapeHtml(name)}</div>
                        <div class="search-item-macros">${calories} kcal · P: ${protein.toFixed(1)}g · C: ${carbs.toFixed(1)}g · F: ${fat.toFixed(1)}g (per 100g)</div>
                    </div>
                    <select class="search-meal-select">
                        <option value="breakfast">Breakfast</option>
                        <option value="lunch">Lunch</option>
                        <option value="dinner">Dinner</option>
                        <option value="snack">Snack</option>
                    </select>
                    <button class="search-add-btn">+ Add</button>
                `;

                const addBtn = div.querySelector('.search-add-btn');
                addBtn.addEventListener('click', () => {
                    const mealType = div.querySelector('.search-meal-select').value;
                    addFood(mealType, {
                        name: name + ' (100g)',
                        calories,
                        protein,
                        carbs,
                        fat,
                    });
                });

                els.searchResults.appendChild(div);
            }
        } catch (err) {
            els.searchResults.innerHTML = '<div class="empty-state">Search failed. Check your connection.</div>';
        }
    }

    // Add food
    function addFood(mealType, food) {
        const key = dateKey(currentDate);
        const dayData = getDayData(key);
        dayData.meals[mealType].push(food);
        save();
        render();
    }

    // Delete food
    function deleteFood(mealType, idx) {
        const key = dateKey(currentDate);
        const dayData = getDayData(key);
        dayData.meals[mealType].splice(idx, 1);
        save();
        render();
    }

    // Events
    els.prevDay.addEventListener('click', () => {
        currentDate.setDate(currentDate.getDate() - 1);
        render();
    });

    els.nextDay.addEventListener('click', () => {
        currentDate.setDate(currentDate.getDate() + 1);
        render();
    });

    els.calorieGoal.addEventListener('change', () => {
        const key = dateKey(currentDate);
        const dayData = getDayData(key);
        dayData.goal = parseInt(els.calorieGoal.value) || 2000;
        save();
        render();
    });

    // Tabs
    $$('.tab').forEach((tab) => {
        tab.addEventListener('click', () => {
            $$('.tab').forEach((t) => t.classList.remove('active'));
            $$('.tab-content').forEach((c) => c.classList.remove('active'));
            tab.classList.add('active');
            $(`#tab-${tab.dataset.tab}`).classList.add('active');
        });
    });

    // Search
    els.searchBtn.addEventListener('click', () => {
        const q = els.foodSearch.value.trim();
        if (q) searchFoods(q);
    });

    els.foodSearch.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const q = els.foodSearch.value.trim();
            if (q) searchFoods(q);
        }
    });

    // Manual form
    els.manualForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = $('#manualName').value.trim();
        const calories = parseFloat($('#manualCalories').value) || 0;
        const protein = parseFloat($('#manualProtein').value) || 0;
        const carbs = parseFloat($('#manualCarbs').value) || 0;
        const fat = parseFloat($('#manualFat').value) || 0;
        const meal = $('#manualMeal').value;

        if (!name) return;

        addFood(meal, { name, calories, protein, carbs, fat });
        els.manualForm.reset();
    });

    // Delete items (event delegation)
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('meal-item-delete')) {
            const mealType = e.target.dataset.meal;
            const idx = parseInt(e.target.dataset.idx);
            deleteFood(mealType, idx);
        }
    });

    // Init
    load();
    render();
})();
