// STIKO Rule Engine for evaluating vaccination status

const StikoRules = {
    standard: [
        {
            id: 'tetanus',
            name: 'Tetanus / Diphtherie',
            intervalYears: 10,
            requiredDosesForBasic: 3,
            type: 'standard'
        },
        {
            id: 'polio',
            name: 'Poliomyelitis (Kinderlähmung)',
            intervalYears: 10, // Refreshed every 10 years for travel, else basic immunization
            requiredDosesForBasic: 4,
            type: 'standard'
        },
        {
            id: 'masern',
            name: 'Masern',
            intervalYears: null, // Lifetime after 2 doses
            requiredDosesForBasic: 2,
            type: 'standard'
        }
    ],
    seasonal: [
        {
            id: 'influenza',
            name: 'Influenza (Grippe)',
            intervalMonths: 12, // Yearly
            type: 'saisonal'
        },
        {
            id: 'covid19',
            name: 'COVID-19',
            intervalMonths: 12, // Yearly boost for certain groups, generic rule for now
            type: 'saisonal'
        }
    ],
    travel: [
        {
            id: 'fsme',
            name: 'FSME',
            intervalYears: 3, // Roughly 3-5 years depending on age/vaccine
            type: 'reise'
        },
        {
            id: 'hepatitis_a',
            name: 'Hepatitis A',
            intervalYears: null, // Lifetime after 2 doses
            requiredDosesForBasic: 2,
            type: 'reise'
        }
    ]
};

class StikoEngine {
    static evaluateStatus(vaccinations) {
        const today = new Date();
        const status = {
            isFullyProtected: true,
            validUntil: null,
            recommendations: []
        };

        const vaxMap = vaccinations.reduce((acc, vax) => {
            if (!acc[vax.diseaseId]) acc[vax.diseaseId] = [];
            acc[vax.diseaseId].push(vax);
            return acc;
        }, {});

        // Sort by date descending
        for (const key in vaxMap) {
            vaxMap[key].sort((a, b) => new Date(b.date) - new Date(a.date));
        }

        // Tetanus Check
        const tetanusVax = vaxMap['tetanus'];
        if (!tetanusVax || tetanusVax.length === 0) {
            status.isFullyProtected = false;
            status.recommendations.push({
                disease: 'Tetanus / Diphtherie',
                reason: 'Grundimmunisierung fehlt',
                due: 'sofort'
            });
        } else {
            const lastTetanus = new Date(tetanusVax[0].date);
            const nextDue = new Date(lastTetanus);
            nextDue.setFullYear(nextDue.getFullYear() + 10);

            if (today >= nextDue) {
                status.isFullyProtected = false;
                status.recommendations.push({
                    disease: 'Tetanus / Diphtherie',
                    reason: 'Auffrischung fällig (>10 Jahre)',
                    due: 'sofort'
                });
            } else {
                if (!status.validUntil || nextDue < status.validUntil) {
                    status.validUntil = nextDue;
                }
            }
        }

        // Influenza Check (seasonal info)
        const fluVax = vaxMap['influenza'];
        const currentYear = today.getFullYear();
        const isFluSeason = today.getMonth() >= 9 || today.getMonth() <= 2; // Oct-Mar

        let hasCurrentFluVax = false;
        if (fluVax && fluVax.length > 0) {
            const lastFlu = new Date(fluVax[0].date);
            if (lastFlu.getFullYear() === currentYear || (lastFlu.getFullYear() === currentYear - 1 && today.getMonth() <= 3)) {
                hasCurrentFluVax = true;
            }
        }

        if (isFluSeason && !hasCurrentFluVax) {
            status.recommendations.push({
                disease: 'Influenza (Grippe)',
                reason: 'Saisonale Impfung empfohlen',
                due: 'diesen Herbst/Winter'
            });
        }

        // Masern Check
        const masernVax = vaxMap['masern'];
        if (!masernVax || masernVax.length < 2) {
            status.recommendations.push({
                disease: 'Masern',
                reason: 'Zweite Dosis fehlt für vollständigen Schutz',
                due: 'sofort'
            });
        }

        return status;
    }
}
window.StikoEngine = StikoEngine;
window.StikoRules = StikoRules;
