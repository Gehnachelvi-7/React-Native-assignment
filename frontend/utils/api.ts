// frontend/utils/api.ts
import API_URL from '../config';

interface ApiOptions extends RequestInit {
    timeout?: number;
    silent?: boolean;
    body?: any;
}

export const apiCall = async (endpoint: string, options: ApiOptions = {}): Promise<any> => {
    const { timeout = 15000, ...fetchOptions } = options;

    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);

    try {
        const defaultHeaders: HeadersInit = {
            'Content-Type': 'application/json',
        };

        const config: RequestInit = {
            ...fetchOptions,
            headers: {
                ...defaultHeaders,
                ...fetchOptions.headers,
            },
            credentials: "include",
            signal: controller.signal,
        };

        if (options.body && typeof options.body !== 'string') {
            config.body = JSON.stringify(options.body);
        }

        const response = await fetch(`${API_URL}${endpoint}`, config);
        clearTimeout(id);

        let data: any = {};
        try {
            data = await response.json();
        } catch (e) {
            data = {};
        }

        if (!response.ok) {
            const message = data?.message || 'Something went wrong';
            const error = new Error(message) as Error & { status?: number };
            error.status = response.status;
            throw error;
        }

        return data;
    } catch (error: any) {
        clearTimeout(id);
        console.error(`API Error (${endpoint}):`, error);

        if (options.silent) {
            throw error;
        }

        if (error.name === 'AbortError') {
            error.message = 'Request timed out. Please check your internet connection and server status.';
        } else if (error.message && error.message.includes('Network request failed')) {
            error.message = 'Network error. Please check your internet connection and ensure the server is running.';
        }

        throw error;
    }
};