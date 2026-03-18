document.addEventListener('DOMContentLoaded', async () => {
    const store = new window.VaccineStore();
    await store.init();

    // Auto-populate dummy data
    const vaccinations = await store.getInitialDummyData();
    const status = window.StikoEngine.evaluateStatus(vaccinations);

    const path = window.location.pathname;

    // --- HOME PAGE LOGIC ---
    if (path.endsWith('index.html') || path === '/' || path.endsWith('Impfausweis/')) {
        const statusTitle = document.querySelector('h3.text-2xl.font-bold');
        const validUntilText = document.querySelector('p.text-xs.mt-4.bg-brand-yellow\\/10');

        if (statusTitle && validUntilText) {
            if (status.isFullyProtected) {
                statusTitle.textContent = 'Vollständig geschützt';
                if (status.validUntil) {
                    validUntilText.textContent = `Auffrischung: ${status.validUntil.toLocaleDateString('de-DE')}`;
                } else {
                    validUntilText.textContent = 'Grundimmunisiert';
                }
            } else {
                statusTitle.textContent = 'Schutz unvollständig';
                validUntilText.textContent = 'Bitte Empfehlungen prüfen';
                validUntilText.classList.replace('bg-brand-yellow/10', 'bg-red-500/20');
                validUntilText.classList.add('text-red-100');
            }
        }

        // Letzte Aktivitäten update
        const activitiesContainer = document.querySelector('.px-4.pb-4 .space-y-3');
        if (activitiesContainer) {
            activitiesContainer.innerHTML = ''; // clear dummy
            const recent = [...vaccinations].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);

            recent.forEach(v => {
                const diffTime = Math.abs(new Date() - new Date(v.date));
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                let timeStr = diffDays === 0 ? 'Heute' : (diffDays === 1 ? 'Gestern' : `Vor ${diffDays} Tg.`);
                if (diffDays > 30) timeStr = `Vor ${Math.floor(diffDays / 30)} Mon.`;

                const icon = v.type === 'standard' ? 'vaccines' : (v.type === 'saisonal' ? 'coronavirus' : 'medical_services');

                activitiesContainer.innerHTML += `
                <div class="flex items-center gap-4 p-3 bg-white/20 rounded-lg border-b border-black/5">
                    <div class="size-10 rounded-full bg-black flex items-center justify-center text-brand-yellow">
                        <span class="material-symbols-outlined text-[20px]">${icon}</span>
                    </div>
                    <div class="flex-1">
                        <p class="text-sm font-bold">${v.name}</p>
                        <p class="text-xs text-black/60">Erhalten am ${new Date(v.date).toLocaleDateString('de-DE')}</p>
                    </div>
                    <span class="text-xs font-medium text-black/40">${timeStr}</span>
                </div>`;
            });
        }
    }

    // --- PASS PAGE LOGIC ---
    if (path.endsWith('pass.html')) {
        const main = document.querySelector('main');

        // Group logic
        const standardVax = vaccinations.filter(v => v.type === 'standard');
        const seasonalVax = vaccinations.filter(v => v.type === 'saisonal');
        const travelVax = vaccinations.filter(v => v.type === 'reise');

        let html = '';

        const createSection = (title, vaxs, isCurrent) => {
            if (vaxs.length === 0) return '';
            let vhtml = `
            <section>
                <div class="flex items-center justify-between mb-3">
                    <h3 class="text-sm font-bold uppercase tracking-wider text-black/60">${title}</h3>
                    ${isCurrent ? '<span class="text-[10px] bg-black text-white px-2 py-0.5 rounded-full font-bold">AKTUELL</span>' : ''}
                </div>
                <div class="space-y-3">
            `;

            vaxs.forEach(v => {
                vhtml += `
                <div class="bg-white/40 backdrop-blur-sm border border-black/10 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                    <div class="flex items-start gap-4">
                        <div class="bg-black text-brand-yellow p-2 rounded-lg">
                            <span class="material-symbols-outlined text-2xl">vaccines</span>
                        </div>
                        <div class="flex-1">
                            <div class="flex justify-between items-start">
                                <h4 class="font-bold text-black">${v.name}</h4>
                                <span class="text-xs font-medium text-black/60">${new Date(v.date).toLocaleDateString('de-DE')}</span>
                            </div>
                            <p class="text-xs text-black/60 mt-1">${v.vaccineName || 'Unbekannt'}</p>
                            <div class="mt-3 pt-3 border-t border-black/10 flex justify-between items-center">
                                <div class="flex items-center gap-1.5">
                                    <span class="text-[10px] text-black/40 font-medium">CHARGE:</span>
                                    <span class="text-[11px] font-mono font-bold text-black">#${v.batch || '---'}</span>
                                </div>
                                <button class="text-black text-xs font-bold flex items-center gap-1 hover:underline">
                                    Details <span class="material-symbols-outlined text-sm">chevron_right</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                `;
            });

            vhtml += `</div></section>`;
            return vhtml;
        };

        html += createSection('Standardimpfungen', standardVax, status.isFullyProtected);
        html += createSection('Saisonal', seasonalVax, false);
        html += createSection('Reise', travelVax, false);

        // Append add button
        html += `
        <div class="pt-4">
            <button class="w-full flex items-center justify-center gap-2 bg-black text-white font-bold py-4 rounded-xl border-2 border-transparent hover:opacity-90 transition-all shadow-lg active:scale-[0.98]" onclick="window.location.href='add.html'">
                <span class="material-symbols-outlined text-brand-yellow">add_circle</span>
                Impfung hinzufügen
            </button>
        </div>`;

        if (main) main.innerHTML = html;
    }

    // --- ADD IMPFUNG PAGE LOGIC ---
    if (path.endsWith('add.html')) {
        let selectedType = null;
        let selectedName = null;
        let selectedId = null;

        const typeButtons = document.querySelectorAll('section:nth-of-type(1) button');
        typeButtons.forEach((btn, idx) => {
            btn.addEventListener('click', () => {
                // Remove selected styling
                typeButtons.forEach(b => {
                    b.classList.remove('bg-white/40', 'border-black', 'shadow-sm', 'dark:bg-slate-700');
                    b.classList.add('border-transparent');
                });

                // Add selected styling
                btn.classList.add('bg-white/40', 'border-black', 'shadow-sm');
                btn.classList.remove('border-transparent');

                // Identify selected
                if (idx === 0) { selectedId = 'covid19'; selectedName = 'COVID-19'; selectedType = 'saisonal'; }
                if (idx === 1) { selectedId = 'influenza'; selectedName = 'Influenza (Grippe)'; selectedType = 'saisonal'; }
                if (idx === 2) { selectedId = 'fsme'; selectedName = 'FSME'; selectedType = 'reise'; }
                if (idx === 3) { selectedId = 'tetanus'; selectedName = 'Tetanus / Diphtherie'; selectedType = 'standard'; }
            });
        });

        const saveBtn = document.querySelector('.fixed.bottom-0 button');
        const dateInput = document.querySelector('input[type="date"]');
        const batchInput = document.querySelector('input[placeholder*="z.B. AB1234"]');
        const manufacturerInput = document.querySelector('input[placeholder*="BioNTech"]');

        if (saveBtn) {
            saveBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                if (!selectedId) return alert('Bitte Impfstoff wählen');
                if (!dateInput.value) return alert('Bitte Datum wählen');

                await store.add({
                    diseaseId: selectedId,
                    name: selectedName,
                    date: dateInput.value,
                    vaccineName: manufacturerInput ? manufacturerInput.value : '',
                    batch: batchInput ? batchInput.value : '',
                    type: selectedType
                });

                window.location.href = 'pass.html';
            });
        }
    }

    // --- TERMINE PAGE LOGIC ---
    if (path.endsWith('termine.html')) {
        const nextAppmntSection = document.querySelector('section:nth-of-type(1)');
        const recSection = document.querySelector('section:nth-of-type(2)');

        if (recSection && status.recommendations) {
            const listContainer = recSection.querySelector('.space-y-3');
            listContainer.innerHTML = '';

            if (status.recommendations.length === 0) {
                listContainer.innerHTML = `
                <div class="bg-white/40 backdrop-blur-sm border border-black/10 rounded-xl p-4 shadow-sm flex items-start gap-3">
                    <div class="mt-1">
                        <span class="material-symbols-outlined text-green-600">check_circle</span>
                    </div>
                    <div class="flex-1">
                        <h4 class="font-bold text-black text-sm">Alles auf dem neuesten Stand</h4>
                        <p class="text-xs text-black/70 leading-relaxed">Aktuell gibt es keine offenen STIKO-Empfehlungen für Sie.</p>
                    </div>
                </div>`;
            } else {
                status.recommendations.forEach(r => {
                    listContainer.innerHTML += `
                    <div class="bg-red-500/10 backdrop-blur-sm border border-red-500/20 rounded-xl p-4 shadow-sm flex items-start gap-3">
                        <div class="mt-1">
                            <span class="material-symbols-outlined text-red-600">warning</span>
                        </div>
                        <div class="flex-1">
                            <div class="flex justify-between items-center mb-1">
                                <h4 class="font-bold text-black text-sm">${r.disease}</h4>
                                <span class="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded-full font-bold">FÄLLIG</span>
                            </div>
                            <p class="text-xs text-black/70 leading-relaxed mb-3">${r.reason}. Fällig: ${r.due}.</p>
                            <button class="bg-black text-brand-yellow font-bold py-2 px-3 rounded-lg border border-black/10 transition-colors w-full flex justify-center items-center gap-1 shadow-md">
                                Termin planen <span class="material-symbols-outlined text-[14px]">event</span>
                            </button>
                        </div>
                    </div>`;
                });
            }
        }

        // Update Next Appointment logic roughly based on recs
        if (nextAppmntSection) {
            if (status.recommendations.length > 0) {
                // We have a due recommendation
                const rec = status.recommendations[0];
                nextAppmntSection.innerHTML = `
                <div class="flex items-center justify-between mb-4">
                    <h3 class="text-sm font-bold uppercase tracking-wider text-black/60">Anstehender Termin</h3>
                </div>
                <div class="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-start gap-4 shadow-sm relative overflow-hidden cursor-pointer">
                    <div class="absolute -right-4 -top-4 opacity-5">
                        <span class="material-symbols-outlined text-[100px] text-red-700">warning</span>
                    </div>
                    <div class="flex flex-col items-center justify-center bg-red-600 min-w-[64px] h-[64px] rounded-lg shadow-sm z-10 text-white">
                        <span class="text-[10px] font-bold uppercase tracking-widest mt-1">ASAP</span>
                        <span class="material-symbols-outlined mb-1">priority_high</span>
                    </div>
                    <div class="flex-1 z-10">
                        <div class="flex justify-between items-start">
                            <h4 class="text-black font-bold text-lg leading-tight">${rec.disease}</h4>
                        </div>
                        <p class="text-red-700/80 text-sm mt-1 font-bold">${rec.reason}</p>
                        <div class="flex items-center gap-1.5 mt-3 pt-3 border-t border-red-500/20">
                            <span class="material-symbols-outlined text-[14px] text-black/60">location_on</span>
                            <span class="text-xs font-semibold text-black/80">Hausarztpraxis</span>
                        </div>
                    </div>
                </div>`;
            }
        }
    }

    // --- PROFIL PAGE LOGIC ---
    if (path.endsWith('profil.html')) {
        const importBtn = document.getElementById('excel-import-btn');
        const importInput = document.getElementById('excel-import-input');

        if (importBtn && importInput) {
            importBtn.addEventListener('click', () => importInput.click());

            importInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (!file) return;

                const reader = new FileReader();
                reader.onload = async (event) => {
                    try {
                        const data = new Uint8Array(event.target.result);
                        const workbook = XLSX.read(data, { type: 'array' });
                        const firstSheetName = workbook.SheetNames[0];
                        const worksheet = workbook.Sheets[firstSheetName];
                        const jsonData = XLSX.utils.sheet_to_json(worksheet);

                        if (jsonData.length === 0) {
                            alert('Keine Daten in der Datei gefunden.');
                            return;
                        }

                        let importCount = 0;
                        for (const row of jsonData) {
                            const diseaseName = row['Krankheit'] || row['Disease'] || '';
                            const dateStr = row['Datum'] || row['Date'] || '';
                            const vaccineName = row['Impfstoff'] || row['Vaccine'] || '';
                            const batch = row['Charge'] || row['Batch'] || '';
                            const category = (row['Kategorie'] || row['Category'] || 'standard').toLowerCase();

                            if (!diseaseName || !dateStr) continue;

                            // Simple mapping
                            let diseaseId = diseaseName.toLowerCase().trim();
                            if (diseaseId.includes('tetanus')) diseaseId = 'tetanus';
                            else if (diseaseId.includes('covid')) diseaseId = 'covid19';
                            else if (diseaseId.includes('grippe') || diseaseId.includes('flu')) diseaseId = 'influenza';
                            else if (diseaseId.includes('fsme')) diseaseId = 'fsme';
                            else if (diseaseId.includes('masern')) diseaseId = 'masern';
                            else if (diseaseId.includes('polio')) diseaseId = 'polio';

                            // Date parsing
                            let date = null;
                            if (typeof dateStr === 'string' && dateStr.includes('.')) {
                                const [d, m, y] = dateStr.split('.');
                                date = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
                            } else if (typeof dateStr === 'number') {
                                // Excel serial date
                                const serialDate = new Date(Math.round((dateStr - 25569) * 86400 * 1000));
                                date = serialDate.toISOString().split('T')[0];
                            } else {
                                const parsedDate = new Date(dateStr);
                                if (!isNaN(parsedDate.getTime())) {
                                    date = parsedDate.toISOString().split('T')[0];
                                }
                            }

                            if (date) {
                                await store.add({
                                    diseaseId: diseaseId,
                                    name: diseaseName,
                                    date: date,
                                    vaccineName: vaccineName,
                                    batch: batch,
                                    type: category
                                });
                                importCount++;
                            }
                        }

                        alert(`${importCount} Impfungen erfolgreich importiert.`);
                        window.location.href = 'pass.html';
                    } catch (err) {
                        console.error('Import error:', err);
                        alert('Fehler beim Importieren der Datei. Bitte Format prüfen.');
                    }
                };
                reader.readAsArrayBuffer(file);
            });
        }
    }

    // PWA Registration
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then(() => console.log('Service Worker Registered'))
            .catch(err => console.error('Service Worker Error', err));
    }
});
