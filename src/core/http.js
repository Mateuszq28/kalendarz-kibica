export function createFetchJson({ fetchImpl = (...args) => fetch(...args), retries = 2, retryDelayMs = 1500, timeoutMs = 30_000 } = {}) {
    return async url => {
        for (let attempt = 0; ; attempt++) {
            try {
                const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return await response.json();
            } catch (error) {
                if (attempt >= retries) throw error;
                await new Promise(resolve => setTimeout(resolve, retryDelayMs * (attempt + 1)));
            }
        }
    };
}
