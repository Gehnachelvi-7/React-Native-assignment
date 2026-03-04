import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { apiCall } from '../utils/api';
import { useRouter } from 'expo-router';

interface User {
    username: string;
}

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    error: string | null;
    login: (username: string) => void;
    logout: () => Promise<void>;
    checkAuth: () => Promise<void>;
    retry: () => void;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    isLoading: false,
    error: null,
    login: () => {},
    logout: async () => {},
    checkAuth: async () => {},
    retry: () => {},
});

export const useAuth = () => useContext(AuthContext);

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    const checkAuth = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const data = await apiCall('/isLoggedIn', {
                silent: true,
                timeout: 5000,
            });

            setUser({ username: data.username });
        } catch (err: any) {
            if (
                err.name === 'AbortError' ||
                (err.message && err.message.includes('Network request failed'))
            ) {
                setError(err.message || 'Network error');
            } else {
                // Not logged in is normal case
                setUser(null);
            }
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        checkAuth();
    }, []);

    const retry = () => {
        checkAuth();
    };

    const login = (username: string) => {
        setUser({ username });
        router.replace('/(tabs)');
    };

    const logout = async () => {
        try {
            await apiCall('/logout', { method: 'POST' });
        } catch (error) {
            console.error("Logout failed", error);
        } finally {
            setUser(null);
            router.replace('/(auth)/login');
        }
    };

    return (
        <AuthContext.Provider
            value={{ user, isLoading, error, login, logout, checkAuth, retry }}
        >
            {children}
        </AuthContext.Provider>
    );
};