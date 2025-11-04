
// src/redux/authSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

/**
 * Default API base url (points to your Express server)
 * Override with REACT_APP_API_BASE in .env if needed.
 */
const API_BASE = (process.env.REACT_APP_API_BASE || "http://localhost:8040") + "/api";

/** Normalize different possible API shapes into { authenticated, user } **/
function normalizeAuthResponse(data) {
    if (!data) return { authenticated: false, user: null };

    if (typeof data.authenticated === "boolean") {
        return { authenticated: !!data.authenticated, user: data.user ?? null };
    }

    if (typeof data.success === "boolean") {
        return { authenticated: !!data.success, user: data.user ?? null };
    }

    if (data.user) return { authenticated: true, user: data.user };

    if (data.token || data.session) return { authenticated: true, user: data.user ?? null };

    return { authenticated: false, user: null };
}

/** Thunks **/

// Check auth (backend: GET /api/check-auth)
export const authCheck = createAsyncThunk(
    "auth/checkAuth",
    async (_, { rejectWithValue }) => {
        const res = await fetch(`${API_BASE}/check-auth`, {
            credentials: "include",
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            const message = data?.message || data?.error || `Auth check failed (${res.status})`;
            return rejectWithValue(message);
        }

        return normalizeAuthResponse(data);
    }
);

// Login (backend expects POST /api/login with { user_name, password })
export const loginUser = createAsyncThunk(
    "auth/user-login",
    async ({ user_name, password }, { rejectWithValue }) => {
        const res = await fetch(`${API_BASE}/login`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user_name, password }),
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            const message = data?.message || data?.error || "Login failed";
            return rejectWithValue(message);
        }

        const normalized = normalizeAuthResponse(data);

        // If backend returned 2xx but different shape, assume authenticated
        if (!normalized.authenticated && (data.user || data.token || res.ok)) {
            normalized.authenticated = true;
            normalized.user = normalized.user ?? data.user ?? null;
        }

        return normalized;
    }
);

// Logout (backend: POST /api/logout)
export const logoutUser = createAsyncThunk(
    "auth/logoutUser",
    async (_, { rejectWithValue }) => {
        const res = await fetch(`${API_BASE}/logout`, {
            method: "POST",
            credentials: "include",
        });

        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            const message = data?.message || data?.error || `Logout failed (${res.status})`;
            return rejectWithValue(message);
        }

        return true;
    }
);

/** Slice **/

const authSlice = createSlice({
    name: "auth",
    initialState: {
        authenticated: false,
        user: null,
        status: "idle", // 'idle' | 'loading' | 'succeeded' | 'failed'
        error: null,
    },
    reducers: {
        resetAuthError(state) {
            state.error = null;
        },
        localLogout(state) {
            state.authenticated = false;
            state.user = null;
            state.status = "idle";
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            // authCheck
            .addCase(authCheck.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(authCheck.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.authenticated = !!action.payload?.authenticated;
                state.user = action.payload?.user ?? null;
            })
            .addCase(authCheck.rejected, (state, action) => {
                state.status = "failed";
                state.authenticated = false;
                state.user = null;
                state.error = action.payload || action.error?.message;
            })

            // loginUser
            .addCase(loginUser.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(loginUser.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.authenticated = !!action.payload?.authenticated;
                state.user = action.payload?.user ?? null;
            })
            .addCase(loginUser.rejected, (state, action) => {
                state.status = "failed";
                state.authenticated = false;
                state.user = null;
                state.error = action.payload || action.error?.message;
            })

            // logoutUser
            .addCase(logoutUser.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(logoutUser.fulfilled, (state) => {
                state.status = "succeeded";
                state.authenticated = false;
                state.user = null;
            })
            .addCase(logoutUser.rejected, (state, action) => {
                state.status = "failed";
                state.authenticated = false;
                state.user = null;
                state.error = action.payload || action.error?.message;
            });
    },
});

export const { resetAuthError, localLogout } = authSlice.actions;
export default authSlice.reducer;

/** Selectors **/
export const selectAuth = (state) => state.auth;
export const selectIsAuthenticated = (state) => !!state.auth.authenticated;
export const selectAuthStatus = (state) => state.auth.status;
export const selectAuthError = (state) => state.auth.error;
