/** localStorage, który nigdy nie rzuca (tryb prywatny, blokada, brak miejsca). */
export function createStore(getStorage) {
    return {
        load(key) {
            try { return JSON.parse(getStorage().getItem(key)); } catch { return null; }
        },
        save(key, value) {
            try { getStorage().setItem(key, JSON.stringify(value)); return true; } catch { return false; }
        },
    };
}
