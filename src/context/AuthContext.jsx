import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import tokenManager from '../utils/tokenManager';
import { isSuperAdminRole } from '../utils/roleRedirect';
import { authAPI } from '../api/auth.api';


const AuthContext = createContext(null);

const isProd = process.env.NODE_ENV === 'production';
const log = (...args) => { if (!isProd) console.log(...args); };

const getInitialAuthState = () => {
    try {
        const token = tokenManager.getToken();
        if (!token || !tokenManager.isCurrentTokenValid()) {
            tokenManager.clearAuthData();
            return { status: 'unauthenticated', user: null };
        }
        const userData = tokenManager.getUser();
        if (!userData) {
            tokenManager.clearAuthData();
            return { status: 'unauthenticated', user: null, isEmailVerified: false };
        }
        const role = userData?.role || userData?.department || null;
        const verified = isSuperAdminRole(role) || tokenManager.isEmailVerified();
        if (!verified) {
            return { status: 'unauthenticated', user: null, isEmailVerified: false };
        }
        return { status: 'authenticated', user: userData, isEmailVerified: true };
    } catch {
        return { status: 'unauthenticated', user: null, isEmailVerified: false };
    }
};

export function AuthProvider({ children }) {
    const [authState, setAuthState] = useState(getInitialAuthState);

    const loadAuth = useCallback(() => {
        setAuthState(getInitialAuthState());
    }, []);

    // Run once on mount. Re-run on the custom tokenExpired event (fired by tokenManager's
    // own scheduled timers), not on every route change — route changes don't change
    // whether the token is valid.
    useEffect(() => {
        loadAuth();

        const handleTokenExpired = (event) => {
            log('AuthContext: token expired -', event.detail?.message || 'session expired');
            tokenManager.clearAuthData();
            setAuthState({ status: 'unauthenticated', user: null });
        };

        const handleLoginSuccess = () => {
            log('AuthContext: login success event received');
            loadAuth();
        };

        const handleStorageChange = (event) => {
            if (!event.key || ['token', 'user', 'token_expiry', 'email_verified'].includes(event.key)) {
                loadAuth();
                tokenManager.scheduleTimers();
            }
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                loadAuth();
                tokenManager.scheduleTimers();
            }
        };

        window.addEventListener('tokenExpired', handleTokenExpired);
        window.addEventListener('loginSuccess', handleLoginSuccess);
        window.addEventListener('storage', handleStorageChange);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        tokenManager.scheduleTimers();

        return () => {
            window.removeEventListener('tokenExpired', handleTokenExpired);
            window.removeEventListener('loginSuccess', handleLoginSuccess);
            window.removeEventListener('storage', handleStorageChange);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            tokenManager.clearTimers();
        };
    }, [loadAuth]);

    // logout is exposed so any component (e.g. a logout button) can update
    // context state immediately instead of waiting on a re-mount.
    const logout = useCallback(() => {
        authAPI.logout().catch(() => {});
        tokenManager.clearAuthData();
        tokenManager.clearPendingVerification();
        tokenManager.clearTimers();
        setAuthState({ status: 'unauthenticated', user: null, isEmailVerified: false });
    }, []);

    // Call after a successful login API call to sync context immediately
    // without a full page reload.
    const refreshAuth = useCallback(() => {
        loadAuth();
    }, [loadAuth]);

    const userRole = authState.user?.role || authState.user?.department || null;
    const isSuperAdmin = isSuperAdminRole(userRole);
    const isEmailVerified = Boolean(authState.isEmailVerified) || isSuperAdmin;

    const value = useMemo(
        () => ({
            status: authState.status,
            user: authState.user,
            userRole,
            isSuperAdmin,
            isEmailVerified,
            isAuthenticated: authState.status === 'authenticated',
            isChecking: authState.status === 'checking',
            logout,
            refreshAuth,
        }),
        [authState.status, authState.user, authState.isEmailVerified, userRole, isSuperAdmin, isEmailVerified, logout, refreshAuth]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return ctx;
}