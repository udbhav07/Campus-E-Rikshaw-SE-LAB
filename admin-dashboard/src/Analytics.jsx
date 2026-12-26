import React, { useEffect, useState } from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { api } from './api';

export default function Analytics() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        api('/api/admin/analytics')
            .then(setData)
            .catch((err) => setError(err.message));
    }, []);

    if (error) return <div className="page error">{error}</div>;
    if (!data) return <div className="page">Loading analytics...</div>;

    return (
        <div className="page">
            <h1 className="page-title">Analytics</h1>

            <div className="stats">
                <div className="box">
                    <p className="muted">Total rides</p>
                    <p className="stat-value">{data.totals.totalRides}</p>
                </div>
                <div className="box">
                    <p className="muted">Completed</p>
                    <p className="stat-value">{data.totals.completedRides}</p>
                </div>
                <div className="box">
                    <p className="muted">Cancelled</p>
                    <p className="stat-value">{data.totals.cancelledRides}</p>
                </div>
            </div>

            <div className="box">
                <h2>Rides in the last 7 days</h2>
                <div className="chart">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.chartData}>
                            <CartesianGrid stroke="var(--border)" vertical={false} />
                            <XAxis dataKey="date" stroke="var(--text-muted)" tickLine={false} />
                            <YAxis stroke="var(--text-muted)" allowDecimals={false} axisLine={false} tickLine={false} width={32} />
                            <Tooltip cursor={{ fill: 'var(--background-grey)' }} />
                            <Bar dataKey="rides" name="Rides" fill="var(--primary)" maxBarSize={48} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
