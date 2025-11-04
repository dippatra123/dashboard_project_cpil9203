import React, { useEffect, useState } from "react";
import {
    LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer
} from "recharts";

const CustomLineChart = ({ title, data, color }) => (
    <div
        style={{
            background: "#1b61c9ff",
            padding: "1rem",
            borderRadius: "10px",
            color: "#fff",
            flex: "1 1 320px",
            height: 300,
            minWidth: 320,
            boxSizing: "border-box",
        }}
    >
        <h5 style={{ textAlign: "center", marginBottom: "0.5rem" }}>{title}</h5>
        <div style={{ width: "100%", height: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 16, right: 20, bottom: 20, left: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.12)" />
                    <XAxis dataKey="day" stroke="#f5eaeab6" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#fff" tick={{ fontSize: 11 }} tickFormatter={(v) => Number(v).toFixed(2)} />
                    <Tooltip contentStyle={{ background: "#1f4fa0", border: "none" }} itemStyle={{ color: "#fff" }} />
                    <Line
                        type="monotone"
                        dataKey="value"
                        stroke={color || "#ffd166"}
                        strokeWidth={2}
                        dot={{ r: 2 }}
                        activeDot={{ r: 4 }}
                        connectNulls
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    </div>
);

export default function EMSdahboard() {
    const [charts, setCharts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                setError(null);

                // ✅ FIX: Include credentials for protected endpoint
                const res = await fetch("http://172.16.80.135:8040/api/ems-dashboard/data", {
                    credentials: "include" // This sends cookies with the request
                });

                if (!res.ok) {
                    if (res.status === 401) {
                        throw new Error("Authentication required. Please log in again.");
                    }
                    throw new Error(`Network error: ${res.status}`);
                }

                const json = await res.json();

                // ✅ FIX: Better response handling
                if (!json.success) {
                    throw new Error(json.message || "API request failed");
                }

                const raw = json.data || [];

                // ✅ FIX: Validate we have data
                if (!Array.isArray(raw)) {
                    throw new Error("Invalid data format received from API");
                }

                console.log("Raw data received:", raw); // Debug log

                const groupedByMeter = {};

                raw.forEach((r, index) => {
                    try {
                        // ✅ FIX: More robust field extraction
                        const meter = r.meter_no ?? r.meterNo ?? `meter_${index}`;
                        const machine = r.machine_name ?? r.machineName ?? `Meter ${meter}`;

                        // Handle various possible value fields
                        const val = r.ems_total ?? r.value ?? r.reading_value ?? 0;
                        const numericVal = (val === null || val === undefined || val === "")
                            ? 0
                            : Number(val);

                        let day = "unknown";
                        if (r.reading_date) {
                            const d = new Date(r.reading_date);
                            if (!isNaN(d)) day = d.toISOString().slice(0, 10);
                        } else if (r.date) {
                            const d = new Date(r.date);
                            if (!isNaN(d)) day = d.toISOString().slice(0, 10);
                        }

                        if (!groupedByMeter[meter]) {
                            groupedByMeter[meter] = { meter, machine, rows: [] };
                        }
                        groupedByMeter[meter].rows.push({
                            day,
                            value: isNaN(numericVal) ? 0 : Number(numericVal.toFixed(3))
                        });
                    } catch (itemError) {
                        console.warn(`Error processing item ${index}:`, itemError);
                    }
                });

                const result = Object.keys(groupedByMeter).map((meterKey) => {
                    const { meter, machine, rows } = groupedByMeter[meterKey];

                    const byDay = rows.reduce((acc, r) => {
                        acc[r.day] = (acc[r.day] || 0) + r.value;
                        return acc;
                    }, {});

                    const chartData = Object.keys(byDay)
                        .sort()
                        .map((day) => ({
                            day,
                            value: Number(byDay[day].toFixed(3))
                        }));

                    return { meter, machine, chartData };
                });

                result.sort((a, b) => {
                    const na = Number(a.meter), nb = Number(b.meter);
                    if (!isNaN(na) && !isNaN(nb)) return na - nb;
                    return String(a.meter).localeCompare(String(b.meter));
                });

                setCharts(result);

            } catch (error) {
                console.error("Fetch EMS Data Error:", error);
                setError(error.message);
                setCharts([]);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    if (loading) {
        return (
            <div className="container text-center mt-5">
                <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                </div>
                <h4 className="mt-2">Loading dashboard data...</h4>
            </div>
        );
    }

    if (error) {
        return (
            <div className="container mt-5">
                <div className="alert alert-danger" role="alert">
                    <h4>Error Loading Dashboard</h4>
                    <p>{error}</p>
                    <small>Please check your connection and try again.</small>
                </div>
            </div>
        );
    }

    if (!charts || charts.length === 0) {
        return (
            <div className="container mt-5">
                <div className="alert alert-warning text-center">
                    <h4>No meter data available</h4>
                    <p>There might be no data in the database or the data format doesn't match expectations.</p>
                </div>
            </div>
        );
    }

    const colors = ["#fa66ffff", "#06d6a0", "#ff7b7b", "#8ec5ff", "#cba1ff", "#ffb86b"];

    return (
        <div className="container" style={{ paddingTop: 12 }}>
            <h3 className="text-center mb-3">📈 EMS Production Dashboard — Meter wise (Line graphs)</h3>

            <div className="mb-3 text-center text-muted">
                Showing data from {charts.length} meter{charts.length !== 1 ? 's' : ''}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "12px" }}>
                {charts.map((c, idx) => (
                    <CustomLineChart
                        key={`${c.meter}-${idx}`}
                        title={`${c.machine} (Meter ${c.meter})`}
                        data={c.chartData}
                        color={colors[idx % colors.length]}
                    />
                ))}
            </div>
        </div>
    );
}