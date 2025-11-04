import React, { useEffect, useMemo, useState } from "react";
import {
    ComposedChart,
    Bar,
    Line,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    ResponsiveContainer,
    LabelList,
    ReferenceLine,
} from "recharts";

const API_URL = "http://172.16.80.135:8040/api/get-data-meter-wise";

function formatDateKey(dateStr) {
    const d = new Date(dateStr);
    if (isNaN(d)) return String(dateStr);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function formatDateLabel(dateKey) {
    if (!dateKey) return "";
    const parts = dateKey.split("-");
    if (parts.length === 3) {
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        const day = d.getDate();
        const month = d.toLocaleString("en-US", { month: "short" });
        const year = String(d.getFullYear()).slice(-2);
        return `${day}-${month}-${year}`;
    }
    return dateKey;
}

function CustomTooltip({ active, payload, label }) {
    if (!active || !payload || payload.length === 0) return null;
    const bar = payload.find((p) => p.dataKey === "bar");
    const line = payload.find((p) => p.dataKey === "per1000");
    return (
        <div style={{
            background: "#fff",
            border: "1px solid #ddd",
            padding: 8,
            borderRadius: 6,
            boxShadow: "0 1px 6px rgba(0,0,0,0.08)"
        }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>{label}</div>
            {bar && <div style={{ fontSize: 13 }}>ems_total: <b>{bar.value}</b></div>}
            {line && <div style={{ fontSize: 13 }}>per 1000NA: <b>{line.value}</b></div>}
        </div>
    );
}

const EMSanalytic = () => {
    const [allMeters, setAllMeters] = useState([]);
    const [currentData, setCurrentData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedMeter, setSelectedMeter] = useState("All");
    const [machineName, setMachineName] = useState("");

    useEffect(() => {
        let mounted = true;
        async function fetchData() {
            setLoading(true);
            setError(null);
            try {
                const res = await fetch(API_URL);

                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
                }

                const json = await res.json();

                if (!mounted) return;

                if (json.success && Array.isArray(json.meters)) {
                    setAllMeters(json.meters);
                    const allData = json.meters.flatMap(meter => meter.data || []);
                    setCurrentData(allData);
                } else {
                    throw new Error("Invalid response format");
                }

            } catch (err) {
                if (mounted) setError(err.message || "Failed to fetch data");
            } finally {
                if (mounted) setLoading(false);
            }
        }
        fetchData();
        return () => { mounted = false; };
    }, []);

    useEffect(() => {
        if (selectedMeter === "All" && !machineName) {
            const allData = allMeters.flatMap(meter => meter.data || []);
            setCurrentData(allData);
        } else {
            let filteredData = [];

            if (selectedMeter !== "All") {
                const selectedMeterData = allMeters.find(meter =>
                    String(meter.meter_no) === selectedMeter
                );
                filteredData = selectedMeterData?.data || [];
            } else {
                filteredData = allMeters.flatMap(meter => meter.data || []);
            }

            // Filter by machine name if provided
            if (machineName) {
                filteredData = filteredData.filter(item =>
                    item.machine_name &&
                    item.machine_name.toLowerCase().includes(machineName.toLowerCase())
                );
            }

            setCurrentData(filteredData);
        }
    }, [selectedMeter, machineName, allMeters]);

    const meters = useMemo(() => {
        const meterList = allMeters.map(meter => String(meter.meter_no));
        return ["All", ...meterList.sort((a, b) => Number(a) - Number(b))];
    }, [allMeters]);

    const machineNames = useMemo(() => {
        const names = new Set();
        allMeters.forEach(meter => {
            meter.data?.forEach(item => {
                if (item.machine_name) {
                    names.add(item.machine_name);
                }
            });
        });
        return ["", ...Array.from(names).sort()];
    }, [allMeters]);

    const chartData = useMemo(() => {
        const grouped = new Map();

        for (const r of currentData) {
            const dateRaw = r.reading_date;
            const key = formatDateKey(dateRaw) || "unknown";

            const emsTotal = Number(r.ems_total) || 0;
            const prodTotal = Number(r.prod_total) || 0;

            const existing = grouped.get(key);
            if (!existing) {
                grouped.set(key, {
                    sumEms: emsTotal,
                    sumProd: prodTotal,
                });
            } else {
                existing.sumEms += emsTotal;
                existing.sumProd += prodTotal;
            }
        }

        const final = Array.from(grouped.entries())
            .map(([dateKey, agg]) => {
                const bar = Number(agg.sumEms.toFixed(3));
                const per1000 = agg.sumProd > 0 ? Number(((agg.sumEms * 1000) / agg.sumProd).toFixed(3)) : 0;

                return {
                    dateKey,
                    date: formatDateLabel(dateKey),
                    bar,
                    per1000,
                };
            })
            .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

        return final;
    }, [currentData]);

    const avgPer1000 = useMemo(() => {
        if (!chartData.length) return 0;
        const sum = chartData.reduce((total, item) => total + (item.per1000 || 0), 0);
        return Number((sum / chartData.length).toFixed(3));
    }, [chartData]);

    const avgEms = useMemo(() => {
        if (!chartData.length) return 0;
        const sum = chartData.reduce((total, item) => total + (item.bar || 0), 0);
        return Number((sum / chartData.length).toFixed(3));
    }, [chartData]);

    const leftMax = useMemo(() => {
        const maxVal = chartData.reduce((max, item) => Math.max(max, item.bar || 0), 0);
        return Math.ceil(maxVal + Math.max(10, maxVal * 0.1));
    }, [chartData]);

    const rightMax = useMemo(() => {
        const maxVal = chartData.reduce((max, item) => Math.max(max, item.per1000 || 0), 0);
        return Math.ceil(maxVal + Math.max(1, maxVal * 0.1));
    }, [chartData]);

    if (loading) {
        return (
            <div style={{ padding: 20, textAlign: 'center' }}>
                <div>Loading analytics data...</div>
            </div>
        );
    }

    if (error) {
        return (
            <div style={{ padding: 20, color: "crimson" }}>
                <h3>Error Loading Data</h3>
                <p>{error}</p>
                <button
                    onClick={() => window.location.reload()}
                    style={{ marginTop: 10, padding: '8px 16px', background: '#007bff', color: 'white', border: 'none', borderRadius: '4px' }}
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div style={{ padding: 16, background: "#fff", borderRadius: 8, margin: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Meter-wise Production Analytics</h2>
                    <p style={{ margin: 0, color: '#666', fontSize: 14 }}>
                        EMS Total vs Per 1000NA • {chartData.length} days of data
                    </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <label style={{ fontWeight: 600, fontSize: 14 }}>Meter:</label>
                        <select
                            value={selectedMeter}
                            onChange={e => setSelectedMeter(e.target.value)}
                            style={{
                                padding: "6px 12px",
                                borderRadius: 6,
                                border: '1px solid #ddd',
                                minWidth: 120
                            }}
                        >
                            {meters.map(m => (
                                <option key={m} value={m}>
                                    {m === "All" ? "All Meters" : `Meter ${m}`}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <label style={{ fontWeight: 600, fontSize: 14 }}>Machine:</label>
                        <select
                            value={machineName}
                            onChange={e => setMachineName(e.target.value)}
                            style={{
                                padding: "6px 12px",
                                borderRadius: 6,
                                border: '1px solid #ddd',
                                minWidth: 150
                            }}
                        >
                            {machineNames.map(name => (
                                <option key={name} value={name}>
                                    {name === "" ? "All Machines" : name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            <ResponsiveContainer width="100%" height={460}>
                <ComposedChart data={chartData} margin={{ top: 20, right: 40, left: 20, bottom: 100 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />

                    <XAxis
                        dataKey="date"
                        angle={-45}
                        textAnchor="end"
                        height={70}
                        interval={0}
                        tick={{ fontSize: 12 }}
                    />

                    <YAxis
                        yAxisId="left"
                        domain={[0, leftMax]}
                        tick={{ fontSize: 12 }}
                        label={{
                            value: 'EMS Total',
                            angle: -90,
                            position: 'insideLeft',
                            style: { textAnchor: 'middle' }
                        }}
                    />

                    <YAxis
                        yAxisId="right"
                        orientation="right"
                        domain={[0, rightMax]}
                        tick={{ fontSize: 12 }}
                        label={{
                            value: 'Per 1000NA',
                            angle: -90,
                            position: 'insideRight',
                            style: { textAnchor: 'middle' }
                        }}
                    />

                    <Tooltip content={<CustomTooltip />} />

                    <Bar
                        dataKey="bar"
                        yAxisId="left"
                        fill="#FFD966"
                        barSize={28}
                    >
                        <LabelList
                            dataKey="bar"
                            position="insideTop"
                            fill="#000"
                            fontSize={11}
                            formatter={(value) => value > 0 ? value : ''}
                        />
                    </Bar>

                    <Line
                        type="monotone"
                        dataKey="per1000"
                        yAxisId="right"
                        stroke="#0044cc"
                        strokeWidth={3}
                        dot={{ r: 4 }}
                    >
                        <LabelList
                            dataKey="per1000"
                            position="top"
                            offset={8}
                            fontSize={10}
                            formatter={(value) => value > 0 ? value : ''}
                        />
                    </Line>

                    <ReferenceLine
                        y={avgPer1000}
                        yAxisId="right"
                        stroke="red"
                        strokeDasharray="3 3"
                        label={{
                            value: `Avg: ${avgPer1000}`,
                            position: "right",
                            fill: "red",
                            fontSize: 12
                        }}
                    />

                    <ReferenceLine
                        y={avgEms}
                        yAxisId="left"
                        stroke="green"
                        strokeDasharray="3 3"
                        label={{
                            value: `Avg EMS: ${avgEms}`,
                            position: "left",
                            fill: "green",
                            fontSize: 12
                        }}
                    />
                </ComposedChart>
            </ResponsiveContainer>

            <div style={{ marginTop: 16, padding: 12, background: '#f8f9fa', borderRadius: 6 }}>
                <div style={{ display: 'flex', gap: 20, fontSize: 14, flexWrap: 'wrap' }}>
                    <div><strong>Data Points:</strong> {chartData.length} days</div>
                    <div><strong>Avg EMS Total:</strong> {avgEms}</div>
                    <div><strong>Avg Per 1000NA:</strong> {avgPer1000}</div>
                    <div><strong>Selected Meter:</strong> {selectedMeter === "All" ? "All Meters" : `Meter ${selectedMeter}`}</div>
                    <div><strong>Selected Machine:</strong> {machineName === "" ? "All Machines" : machineName}</div>
                    <div><strong>Total Meters:</strong> {allMeters.length}</div>
                </div>
            </div>
        </div>
    );
};

export default EMSanalytic;