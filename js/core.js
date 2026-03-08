/**
 * Impfausweis-Anwendung: Kernlogik (Datenmodell, Speicher, STIKO-Engine)
 */

// 1. Datenmodell: Impf-Kategorien (Krankheiten)
const VACCINE_CATEGORIES = {
    TETANUS: 'Tetanus',
    DIPHTHERIE: 'Diphtherie',
    PERTUSSIS: 'Pertussis',
    POLIO: 'Poliomyelitis',
    FSME: 'FSME',
    HEPATITIS_A: 'Hepatitis A',
    HEPATITIS_B: 'Hepatitis B',
    MMR: 'Masern, Mumps, Röteln',
    PNEUMOKOKKEN: 'Pneumokokken',
    HERPES_ZOSTER: 'Herpes Zoster'
};

// 2. STIKO-Regelwerk für Erwachsene (Intervalle in Monaten)
// null = Im Normalfall keine regelmäßige Auffrischung nach der Grundimmunisierung vorgesehen (für die allgemeine Basis-Anzeige)
const STIKO_RULES = {
    [VACCINE_CATEGORIES.TETANUS]: { intervalMonths: 10 * 12 },
    [VACCINE_CATEGORIES.DIPHTHERIE]: { intervalMonths: 10 * 12 },
    [VACCINE_CATEGORIES.PERTUSSIS]: { intervalMonths: 10 * 12 },
    [VACCINE_CATEGORIES.POLIO]: { intervalMonths: 10 * 12 }, // Auffrischung meist einmalig bei Auffrischung der anderen, oft zusammen verabreicht
    [VACCINE_CATEGORIES.FSME]: { intervalMonths: 3 * 12 }, // Konservativer Ansatz: 3 Jahre (sonst oft 3-5 je nach Alter)
    [VACCINE_CATEGORIES.HEPATITIS_A]: { intervalMonths: null },
    [VACCINE_CATEGORIES.HEPATITIS_B]: { intervalMonths: null },
    [VACCINE_CATEGORIES.MMR]: { intervalMonths: null },
    [VACCINE_CATEGORIES.PNEUMOKOKKEN]: { intervalMonths: null },
    [VACCINE_CATEGORIES.HERPES_ZOSTER]: { intervalMonths: null }
};

// 3. LocalStorage Logik
const STORAGE_KEY = 'impfausweis_data';

const AppStore = {
    loadVaccinations() {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    },

    saveVaccinations(vaccinations) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(vaccinations));
    },

    addVaccination(vaccineData) {
        const vaccinations = this.loadVaccinations();
        // Erwartetes vaccineData Format: 
        // { name: "Boostrix Polio", batch: "A1234", date: "2022-05-10", categories: ["Tetanus", "Diphtherie", "Pertussis", "Poliomyelitis"], notes: "" }
        const newEntry = {
            id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
            ...vaccineData
        };
        vaccinations.push(newEntry);

        // Sortiere chronologisch absteigend (neueste zuerst)
        vaccinations.sort((a, b) => new Date(b.date) - new Date(a.date));
        this.saveVaccinations(vaccinations);

        return newEntry;
    }
};

// 4. Regelwerk-Engine
const RuleEngine = {
    /**
     * Bewertet den aktuellen Status für alle Impfkategorien auf Basis der vorhandenen Impfungen.
     */
    evaluateStatus(vaccinations) {
        const status = {};
        const today = new Date();

        for (const categoryName of Object.values(VACCINE_CATEGORIES)) {
            // Finde alle Impfungen, die in sich die gesuchte Kategorie tragen
            const relevantVacs = vaccinations.filter(v =>
                v.categories && v.categories.includes(categoryName)
            );

            if (relevantVacs.length === 0) {
                status[categoryName] = { status: 'MISSING', latest: null, dueDate: null };
                continue;
            }

            // Da vorher sortiert wurde, ist das erste Element die aktuellste Impfung
            const latest = relevantVacs[0];
            const rule = STIKO_RULES[categoryName];

            if (rule.intervalMonths === null) {
                // Keine Auffrischung nach Grundimmunisierung erwartet
                status[categoryName] = { status: 'OK', latest: latest, dueDate: null };
            } else {
                const latestDate = new Date(latest.date);
                const dueDate = new Date(latestDate);
                dueDate.setMonth(dueDate.getMonth() + rule.intervalMonths);

                if (today >= dueDate) {
                    status[categoryName] = { status: 'EXPIRED', latest: latest, dueDate: dueDate };
                } else if (dueDate.getTime() - today.getTime() < 1000 * 60 * 60 * 24 * 30 * 3) {
                    // Auffrischung in weniger als 3 Monaten fällig
                    status[categoryName] = { status: 'DUE_SOON', latest: latest, dueDate: dueDate };
                } else {
                    status[categoryName] = { status: 'OK', latest: latest, dueDate: dueDate };
                }
            }
        }

        return status;
    }
};

// Export für spätere Nutzung
window.ImpfausweisApp = {
    VACCINE_CATEGORIES,
    AppStore,
    RuleEngine
};
