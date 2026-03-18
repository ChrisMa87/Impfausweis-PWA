// IndexedDB wrapper for local storage
class VaccineStore {
    constructor() {
        this.dbName = 'ImpfausweisDB';
        this.storeName = 'vaccinations';
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, 1);

            request.onerror = (event) => {
                console.error("Database error: " + event.target.error);
                reject(event.target.error);
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve();
            };

            request.onupgradeneeded = (event) => {
                this.db = event.target.result;
                const objectStore = this.db.createObjectStore(this.storeName, { keyPath: "id", autoIncrement: true });
                objectStore.createIndex("diseaseId", "diseaseId", { unique: false });
                objectStore.createIndex("date", "date", { unique: false });
            };
        });
    }

    async getAll() {
        if (!this.db) await this.init();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], "readonly");
            const objectStore = transaction.objectStore(this.storeName);
            const request = objectStore.getAll();

            request.onsuccess = (event) => resolve(event.target.result);
            request.onerror = (event) => reject(event.target.error);
        });
    }

    async add(vaccine) {
        if (!this.db) await this.init();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], "readwrite");
            const objectStore = transaction.objectStore(this.storeName);
            const request = objectStore.add(vaccine);

            request.onsuccess = (event) => resolve(event.target.result);
            request.onerror = (event) => reject(event.target.error);
        });
    }

    async delete(id) {
        if (!this.db) await this.init();
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], "readwrite");
            const objectStore = transaction.objectStore(this.storeName);
            const request = objectStore.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = (event) => reject(event.target.error);
        });
    }

    async getInitialDummyData() {
        const data = await this.getAll();
        if (data.length === 0) {
            const dummyData = [
                {
                    diseaseId: 'tetanus',
                    name: 'Tetanus / Diphtherie',
                    date: '2023-08-12',
                    vaccineName: 'Boostrix Polio',
                    batch: 'AC88291B',
                    type: 'standard'
                },
                {
                    diseaseId: 'covid19',
                    name: 'COVID-19',
                    date: '2023-01-05',
                    vaccineName: 'Comirnaty (BioNTech)',
                    batch: 'BNT162B2',
                    type: 'saisonal'
                },
                {
                    diseaseId: 'influenza',
                    name: 'Influenza (Grippe)',
                    date: '2022-10-20',
                    vaccineName: 'Vaxigrip Tetra',
                    batch: 'FLU-22-99',
                    type: 'saisonal'
                }
            ];
            for (const v of dummyData) {
                await this.add(v);
            }
            return await this.getAll();
        }
        return data;
    }
}
window.VaccineStore = VaccineStore;
