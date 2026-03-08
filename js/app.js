document.addEventListener('DOMContentLoaded', () => {

    // Core references
    const { VACCINE_CATEGORIES, AppStore, RuleEngine } = window.ImpfausweisApp;

    // UI Elements
    const tabBtns = document.querySelectorAll('.tab-btn');
    const views = document.querySelectorAll('.view');
    const categoryCheckboxesDiv = document.getElementById('category-checkboxes');
    const addForm = document.getElementById('add-vaccine-form');

    // Initialization
    function init() {
        renderCheckboxes();
        setupTabs();
        updateUI();
    }

    // --- Tab Navigation ---
    function setupTabs() {
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                // Remove active from all
                tabBtns.forEach(b => b.classList.remove('active'));
                views.forEach(v => v.classList.remove('active'));

                // Add active to clicked
                btn.classList.add('active');
                const targetId = btn.getAttribute('data-target');
                document.getElementById(targetId).classList.add('active');
            });
        });

        // Add shortcut button in empty history state
        document.querySelector('.add-shortcut-btn').addEventListener('click', () => {
            document.querySelector('[data-target="add-view"]').click();
        });
    }

    // --- Formulario (Add View) ---
    function renderCheckboxes() {
        categoryCheckboxesDiv.innerHTML = '';
        Object.values(VACCINE_CATEGORIES).forEach(cat => {
            const label = document.createElement('label');
            label.className = 'checkbox-item';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.name = 'vac-categories';
            checkbox.value = cat;

            label.appendChild(checkbox);
            label.appendChild(document.createTextNode(cat));
            categoryCheckboxesDiv.appendChild(label);
        });

        // Set today as default date
        document.getElementById('vac-date').valueAsDate = new Date();
    }

    addForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const date = document.getElementById('vac-date').value;
        const name = document.getElementById('vac-name').value;
        const batch = document.getElementById('vac-batch').value;
        const notes = document.getElementById('vac-notes').value;

        const checkboxes = document.querySelectorAll('input[name="vac-categories"]:checked');
        const categories = Array.from(checkboxes).map(cb => cb.value);

        if (categories.length === 0) {
            alert('Bitte wähle mindestens eine Krankheit aus, die durch den Impfstoff abgedeckt wird.');
            return;
        }

        AppStore.addVaccination({ name, batch, date, categories, notes });

        // Reset and redirect
        addForm.reset();
        document.getElementById('vac-date').valueAsDate = new Date();
        updateUI();

        // Switch to history tab
        document.querySelector('[data-target="history-view"]').click();
    });

    // --- Main UI Updates (Dashboard & History) ---
    function updateUI() {
        const vaccinations = AppStore.loadVaccinations();

        renderHistory(vaccinations);
        renderDashboard(vaccinations);
    }

    // --- History View (Table) ---
    function renderHistory(vaccinations) {
        const tbody = document.getElementById('history-tbody');
        const emptyState = document.getElementById('history-empty');
        const tableContainer = document.querySelector('.table-scroll-container');

        if (vaccinations.length === 0) {
            tbody.innerHTML = '';
            tableContainer.classList.add('hidden');
            emptyState.classList.remove('hidden');
            return;
        }

        tableContainer.classList.remove('hidden');
        emptyState.classList.add('hidden');
        tbody.innerHTML = '';

        // Definierte Reihenfolge der Spalten im gelben Heft (Skeuomorphismus)
        const colOrder = [
            VACCINE_CATEGORIES.TETANUS,
            VACCINE_CATEGORIES.DIPHTHERIE,
            VACCINE_CATEGORIES.PERTUSSIS,
            VACCINE_CATEGORIES.POLIO,
            VACCINE_CATEGORIES.FSME,
            VACCINE_CATEGORIES.HEPATITIS_A,
            VACCINE_CATEGORIES.HEPATITIS_B, // Optional combined or separated depending on how we render
            VACCINE_CATEGORIES.MMR,
            VACCINE_CATEGORIES.PNEUMOKOKKEN,
            VACCINE_CATEGORIES.HERPES_ZOSTER
        ];

        // Helper für zusammengefasste Hep A/B Spalte (wir haben in HTML nur eine Spalte "Hep A / B")
        const isHep = (cat) => cat === VACCINE_CATEGORIES.HEPATITIS_A || cat === VACCINE_CATEGORIES.HEPATITIS_B;

        vaccinations.forEach(vac => {
            const tr = document.createElement('tr');

            // 1. Datum
            const d = new Date(vac.date);
            const dateFormatted = d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });

            let html = `<td class="col-date"><div class="date-text">${dateFormatted}</div></td>`;

            // 2. Name & Charge (Vignette)
            const batchHtml = vac.batch ? `<br><small>Ch.-B.: ${vac.batch}</small>` : '';
            html += `<td class="col-vaccine"><div class="vignette"><strong>${vac.name}</strong>${batchHtml}</div></td>`;

            // 3. Markierungen Krankheiten
            const renderedHep = false;

            tr.innerHTML = html;

            // Füge nun die Checkmarks als TDs hinzu. Wir mappen die colOrder auf die Tabellenspalten
            const tds = [];

            // Tetanus, Diph, Per, Polio, FSME
            tds.push(vac.categories.includes(VACCINE_CATEGORIES.TETANUS));
            tds.push(vac.categories.includes(VACCINE_CATEGORIES.DIPHTHERIE));
            tds.push(vac.categories.includes(VACCINE_CATEGORIES.PERTUSSIS));
            tds.push(vac.categories.includes(VACCINE_CATEGORIES.POLIO));
            tds.push(vac.categories.includes(VACCINE_CATEGORIES.FSME));
            // Hep A / B (Combine)
            tds.push(vac.categories.includes(VACCINE_CATEGORIES.HEPATITIS_A) || vac.categories.includes(VACCINE_CATEGORIES.HEPATITIS_B));
            // MMR
            tds.push(vac.categories.includes(VACCINE_CATEGORIES.MMR));
            // Pneumo
            tds.push(vac.categories.includes(VACCINE_CATEGORIES.PNEUMOKOKKEN));
            // Zoster
            tds.push(vac.categories.includes(VACCINE_CATEGORIES.HERPES_ZOSTER));

            tds.forEach(hasCat => {
                const td = document.createElement('td');
                if (hasCat) {
                    td.innerHTML = `<span class="x-mark">X</span>`;
                }
                tr.appendChild(td);
            });

            // 4. Stempel
            const stampCell = document.createElement('td');
            stampCell.className = "col-stamp";
            stampCell.innerHTML = `<div class="stamp-text">${vac.notes || ''}</div>`;
            tr.appendChild(stampCell);

            tbody.appendChild(tr);
        });
    }

    // --- Dashboard View (Status) ---
    function renderDashboard(vaccinations) {
        const statuses = RuleEngine.evaluateStatus(vaccinations);
        const listDiv = document.getElementById('status-list');
        const globalStatusBanner = document.getElementById('global-status');

        listDiv.innerHTML = '';

        let hasDue = false;
        let hasExpired = false;

        // Render each category
        const sortedCategories = Object.values(VACCINE_CATEGORIES);

        sortedCategories.forEach(cat => {
            const data = statuses[cat];

            const card = document.createElement('div');
            card.className = 'status-card';

            // Construct label and badge logic
            let badgeClass = 'missing';
            let badgeText = 'NIE';
            let infoText = 'Keine Eintragung vorhanden';

            if (data.status === 'OK') {
                badgeClass = 'ok';
                badgeText = 'AKTUELL';

                if (data.dueDate) {
                    infoText = `Nächste Auffrischung: ${data.dueDate.toLocaleDateString('de-DE')}`;
                } else {
                    infoText = `Keine weitere Auffrischung nötig nach STIKO`;
                }
            } else if (data.status === 'DUE_SOON') {
                badgeClass = 'due';
                badgeText = 'BALD FÄLLIG';
                infoText = `Auffrischung empfohlen bis: ${data.dueDate.toLocaleDateString('de-DE')}`;
                hasDue = true;
            } else if (data.status === 'EXPIRED') {
                badgeClass = 'expired';
                badgeText = 'FÄLLIG!';
                infoText = `Auffrischung war fällig am: ${data.dueDate.toLocaleDateString('de-DE')}`;
                hasExpired = true;
            } else if (data.status === 'MISSING') {
                // Keep default missing states
            }

            card.innerHTML = `
                <div>
                    <div class="cat-name">${cat}</div>
                    <div class="cat-info">${infoText}</div>
                </div>
                <div class="status-badge ${badgeClass}">${badgeText}</div>
            `;

            listDiv.appendChild(card);
        });

        // Update global banner
        globalStatusBanner.className = 'status-banner';
        if (hasExpired) {
            globalStatusBanner.textContent = 'Achtung: Auffrischungen sind fällig!';
            globalStatusBanner.classList.add('warning');
        } else if (hasDue) {
            globalStatusBanner.textContent = 'Demnächst stehen Auffrischungen an.';
            globalStatusBanner.classList.add('warning');
        } else {
            globalStatusBanner.textContent = 'Alles aktuell! Keine offenen Auffrischungen.';
            globalStatusBanner.classList.add('ok');
        }
    }

    // Start App
    init();
});
