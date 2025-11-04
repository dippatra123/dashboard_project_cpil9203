import React, { useState, useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import logo from "../asset/logo.png";

import {
    FaBars,
    FaTimes,
    FaIndustry,
    FaFileExcel,
    FaChartPie,
    FaEye,
    FaSignOutAlt,
    FaChartLine,
} from "react-icons/fa";
import "./Sidebar.css";
import { logoutUser } from "../redux/authSlice"; // <-- thunk from your slice

const Sidebar = ({ isAuthenticated = true, user = null, onLogout = null }) => {
    const [isOpen, setIsOpen] = useState(true);
    const [isMobile, setIsMobile] = useState(false);
    const [loadingLogout, setLoadingLogout] = useState(false);

    const location = useLocation();
    const navigate = useNavigate();
    const dispatch = useDispatch();

    useEffect(() => {
        const onResize = () => setIsMobile(window.innerWidth < 900);
        onResize();
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);

    // auto collapse on mobile or route change
    useEffect(() => {
        if (isMobile) setIsOpen(false);
    }, [isMobile, location.pathname]);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === "Escape" && isMobile && isOpen) setIsOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [isMobile, isOpen]);

    const toggleSidebar = () => setIsOpen((s) => !s);

    const menuItems = [
        { name: "Production Entry", path: "/", icon: <FaIndustry /> },
        { name: "Excel Based MIS", path: "/excelpreport", icon: <FaFileExcel /> },
        { name: "EMSdashboard", path: "/dashboard", icon: <FaChartPie /> },
        { name: "EMSanalytic", path: "/emsdashboard", icon: <FaChartLine /> },
        { name: "View Records", path: "/viewrecord", icon: <FaEye /> },
    ];

    if (!isAuthenticated) return null;

    const handleLogout = async () => {
        if (loadingLogout) return;
        setLoadingLogout(true);

        try {
            // Prefer dispatching your redux thunk so state update is centralized
            const result = await dispatch(logoutUser());
            // If you used createAsyncThunk, check result.type for rejected
            if (result.error) {
                console.error("Logout failed:", result.error);
                alert(result.error.message || "Logout failed");
            } else {
                // optional callback prop for parent
                if (onLogout) onLogout();
                navigate("/login", { replace: true });
            }
        } catch (err) {
            console.error("Logout error:", err);
            alert("Logout request failed");
        } finally {
            setLoadingLogout(false);
        }
    };

    return (
        <>
            {isMobile && isOpen && <div className="sidebar-overlay" onClick={toggleSidebar} />}

            <aside
                id="app-sidebar"
                className={`sidebar modern ${isOpen ? "open" : "closed"} ${isMobile ? "mobile" : ""}`}
                aria-expanded={isOpen}
            >
                <div className="sidebar-header">
                    <div className="brand">
                        {isOpen && <img src={logo} alt="Logo" className="logo-img" />}
                        <div className="brand-text">
                            <div className="brand-title">{isOpen ? "EMS Dashboard" : "EMS"}</div>
                            {isOpen && <div className="brand-sub">EMS Dashboard System</div>}
                        </div>
                    </div>

                    <button
                        id="sidebar-toggle"
                        className="toggle-btn"
                        onClick={toggleSidebar}
                        aria-label={isOpen ? "Collapse sidebar" : "Expand sidebar"}
                        title={isOpen ? "Collapse sidebar" : "Expand sidebar"}
                        aria-controls="app-sidebar"
                    >
                        {isOpen ? <FaTimes size={18} /> : <FaBars size={18} />}
                    </button>
                </div>

                <nav className="sidebar-nav" aria-label="Main navigation">
                    <ul>
                        {menuItems.map((item) => (
                            <li key={item.name}>
                                <NavLink
                                    to={item.path}
                                    end={item.path === "/"}
                                    className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                                    title={!isOpen ? item.name : undefined}
                                    onClick={() => isMobile && setIsOpen(false)}
                                >
                                    <span className="icon">{item.icon}</span>
                                    <span className="link-text">{item.name}</span>
                                    <span className="chev" aria-hidden="true">
                                        ›
                                    </span>
                                </NavLink>
                            </li>
                        ))}
                    </ul>
                </nav>

                <div className="sidebar-footer">
                    {isOpen && user && (
                        <div className="sidebar-user" style={{ marginBottom: 8 }}>
                            <div style={{ fontSize: 13, fontWeight: 700 }}>
                                {user.user_name || user.username || "User"}
                            </div>
                            <div style={{ fontSize: 12, opacity: 0.8 }}>{user.role || "role"}</div>
                        </div>
                    )}

                    <button
                        className="btn-logout"
                        title={!isOpen ? "Logout" : "Logout"}
                        onClick={handleLogout}
                        disabled={loadingLogout}
                    >
                        <FaSignOutAlt className="logout-icon" />
                        {isOpen && <span>{loadingLogout ? "Logging out..." : "Logout"}</span>}
                    </button>
                </div>
            </aside>
        </>
    );
};

export default Sidebar;
