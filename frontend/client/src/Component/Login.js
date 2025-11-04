// src/Component/Login.js
import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
    loginUser,
    authCheck,
    selectAuthStatus,
    selectAuthError,
    selectIsAuthenticated,
} from "../redux/authSlice";

const Login = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();

    // local form state
    const [userName, setUserName] = useState("");
    const [password, setPassword] = useState("");
    const [localError, setLocalError] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // selectors from redux
    const status = useSelector(selectAuthStatus); // 'idle' | 'loading' | 'succeeded' | 'failed'
    const remoteError = useSelector(selectAuthError);
    const authenticated = useSelector(selectIsAuthenticated);

    // If already authenticated, redirect to home
    useEffect(() => {
        if (authenticated) {
            navigate("/", { replace: true });
        }
    }, [authenticated, navigate]);

    // Show remote error inside local error area (optional)
    useEffect(() => {
        if (remoteError) setLocalError(remoteError);
    }, [remoteError]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLocalError(null);

        if (!userName.trim() || !password) {
            setLocalError("Please enter both username and password.");
            return;
        }

        setSubmitting(true);

        try {
            // dispatch loginUser thunk and unwrap to get rejection as exception
            await dispatch(loginUser({ userName: userName.trim(), password })).unwrap();

            // Optionally, call authCheck to refresh auth state from server (not strictly required if login returns user info)
            try {
                await dispatch(authCheck()).unwrap();
            } catch (err) {
                // authCheck failed but login succeeded — still navigate
                // console.warn("authCheck after login failed:", err);
            }

            // redirect to home
            navigate("/", { replace: true });
        } catch (err) {
            // err can be a string (rejectWithValue) or Error
            const message = (err && (err.message || err)) || "Login failed";
            setLocalError(message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="login-root">
            <div className="center-wrapper" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
                <div className="glass-card" role="region" aria-label="Login form">
                    <div className="card-inner">
                        <div style={{ marginBottom: 14 }}>
                            <div className="brand">EMS Dashboard</div>
                            <div className="text-muted" style={{ fontSize: 13, marginTop: 6 }}>
                                Sign in to continue
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} noValidate>
                            {localError && <div className="alert" role="alert" style={{ marginBottom: 12 }}>{localError}</div>}

                            <div className="form-group" style={{ marginBottom: 12 }}>
                                <label className="form-label" htmlFor="username">Username</label>
                                <input
                                    id="username"
                                    className="glass-input"
                                    type="text"
                                    value={userName}
                                    onChange={(e) => setUserName(e.target.value)}
                                    autoComplete="username"
                                    disabled={submitting}
                                    placeholder="Enter username"
                                    style={{ width: "100%", marginTop: 6 }}
                                />
                            </div>

                            <div className="form-group" style={{ marginBottom: 16 }}>
                                <label className="form-label" htmlFor="password">Password</label>
                                <input
                                    id="password"
                                    className="glass-input"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    autoComplete="current-password"
                                    disabled={submitting}
                                    placeholder="Enter password"
                                    style={{ width: "100%", marginTop: 6 }}
                                />
                            </div>

                            <button
                                className="login-btn"
                                type="submit"
                                disabled={submitting || status === "loading"}
                                style={{
                                    width: "100%",
                                    padding: "10px 12px",
                                    borderRadius: 10,
                                    fontWeight: 700,
                                }}
                            >
                                {submitting || status === "loading" ? "Signing in..." : "Sign in"}
                            </button>
                        </form>
                    </div>
                </div>
            </div>

            {/* Inline styles (you can move these to Login.css if you prefer) */}
            <style>{`
        .login-root {
          min-height: 100vh;
          padding: 2rem;
          background: linear-gradient(180deg, rgba(13,110,253,0.95), rgba(13,202,240,0.95));
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial;
        }

        .glass-card {
          width: 100%;
          max-width: 420px;
          border-radius: 16px;
          padding: 1px;
          background: linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02));
          box-shadow: 0 8px 32px rgba(31, 38, 135, 0.37);
          border: 1px solid rgba(255,255,255,0.12);
          backdrop-filter: blur(10px) saturate(120%);
          -webkit-backdrop-filter: blur(10px) saturate(120%);
          overflow: hidden;
        }

        .card-inner {
          background: linear-gradient(180deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02));
          padding: 28px;
          border-radius: 14px;
        }

        .brand {
          font-size: 18px;
          font-weight: 700;
          color: #fff;
          text-shadow: 0 1px 0 rgba(0,0,0,0.25);
        }

        .glass-input {
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.12);
          color: #fff;
          padding: 10px 12px;
          border-radius: 8px;
          box-shadow: inset 0 -1px 0 rgba(255,255,255,0.02);
        }

        .glass-input::placeholder { color: rgba(255,255,255,0.6); }
        .form-label { color: rgba(255,255,255,0.9); display:block; }
        .text-muted { color: rgba(255,255,255,0.8) !important; }

        .forgot, .signup-link { color: rgba(255,255,255,0.9); }

        .login-btn {
          background: linear-gradient(90deg, rgba(255,255,255,0.12), rgba(255,255,255,0.06));
          border: 1px solid rgba(255,255,255,0.14);
          color: #0b2548;
          backdrop-filter: blur(6px);
          cursor: pointer;
        }

        .login-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .alert {
          background: rgba(255,255,255,0.08);
          color: #fff;
          border: 1px solid rgba(255,255,255,0.08);
          padding: 8px 10px;
          border-radius: 8px;
        }

        @media (max-width: 576px) {
          .card-inner { padding: 18px; }
        }
      `}</style>
        </div>
    );
};

export default Login;
