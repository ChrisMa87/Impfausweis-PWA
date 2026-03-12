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

// 5. STIKO INFO Texte
const STIKO_INFO = {
    [VACCINE_CATEGORIES.TETANUS]: {
        title: "Tetanus (Wundstarrkrampf)",
        text: "Eine durch Bakteriengifte verursachte Erkrankung, oft ausgelöst durch Schmutzverletzungen. Auffrischung alle 10 Jahre empfohlen (meist in Kombination als Td oder Tdap)."
    },
    [VACCINE_CATEGORIES.DIPHTHERIE]: {
        title: "Diphtherie",
        text: "Eine akute, oft lebensbedrohliche Infektion der Atemwege. Auffrischung alle 10 Jahre, typischerweise zusammen mit Tetanus."
    },
    [VACCINE_CATEGORIES.PERTUSSIS]: {
        title: "Pertussis (Keuchhusten)",
        text: "Hochgradig ansteckende Atemwegserkrankung. Erwachsene sollten die nächste fällige Td-Auffrischung einmalig als Tdap (inkl. Pertussis) erhalten."
    },
    [VACCINE_CATEGORIES.POLIO]: {
        title: "Poliomyelitis (Kinderlähmung)",
        text: "Eine potenziell lähmende Viruserkrankung. Bei vollständig grundimmunisierten Erwachsenen ist routinemäßig keine Auffrischung notwendig (Ausnahme: Reisen in Endemiegebiete)."
    },
    [VACCINE_CATEGORIES.FSME]: {
        title: "FSME (Zeckenschutzimpfung)",
        text: "Schutz gegen virale Hirnhautentzündung durch Zecken. In Risikogebieten empfiehlt die STIKO eine Auffrischung in der Regel alle 3-5 Jahre (abhängig von Alter und Impfstoff)."
    },
    [VACCINE_CATEGORIES.HEPATITIS_A]: {
        title: "Hepatitis A",
        text: "Leberentzündung, oft übertragen durch verunreinigtes Wasser/Essen. Indikationsimpfung, z.B. für bestimmte Risikogruppen oder bei Reisen."
    },
    [VACCINE_CATEGORIES.HEPATITIS_B]: {
        title: "Hepatitis B",
        text: "Übertragung durch Blut und andere Körperflüssigkeiten. Oft als Kombi-Impfung mit Hep A oder im Kindesalter verabreicht."
    },
    [VACCINE_CATEGORIES.MMR]: {
        title: "Masern, Mumps, Röteln",
        text: "Für alle nach 1970 geborenen Erwachsenen mit unklarem Impfstatus oder nur einer Impfung in der Kindheit wird eine einmalige Impfung empfohlen."
    },
    [VACCINE_CATEGORIES.PNEUMOKOKKEN]: {
        title: "Pneumokokken",
        text: "Die STIKO empfiehlt die Impfung als Standardimpfung für alle Personen ab 60 Jahren."
    },
    [VACCINE_CATEGORIES.HERPES_ZOSTER]: {
        title: "Herpes Zoster (Gürtelrose)",
        text: "Empfohlen als Standardimpfung für Personen ab 60 Jahren, für Personen mit erhöhter gesundheitlicher Gefährdung bereits ab 50 Jahren."
    }
};

// Export für spätere Nutzung
window.ImpfausweisApp = {
    VACCINE_CATEGORIES,
    AppStore,
    RuleEngine,
    STIKO_INFO
};
