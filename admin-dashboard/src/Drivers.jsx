import React, { useEffect, useState } from 'react';
import { api } from './api';

const EMPTY_FORM = { name: '', email: '', password: '', phone: '', license: '', vehiclePlate: '' };

export default function Drivers({ suspensionsOnly = false }) {
    const [allDrivers, setAllDrivers] = useState([]);
    const [error, setError] = useState('');
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [formError, setFormError] = useState('');

    const drivers = suspensionsOnly ? allDrivers.filter((driver) => !driver.isActive) : allDrivers;

    const fetchDrivers = () =>
        api('/api/admin/drivers')
            .then(setAllDrivers)
            .catch((err) => setError(err.message));

    useEffect(() => {
        fetchDrivers();
    }, []);

    const toggleSuspend = async (id) => {
        setError('');
        try {
            await api(`/api/admin/drivers/${id}/suspend`, { method: 'PUT' });
            await fetchDrivers();
        } catch (err) {
            setError(err.message);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setFormError('');
        try {
            await api('/api/admin/register-driver', { method: 'POST', body: formData });
            setShowForm(false);
            setFormData(EMPTY_FORM);
            await fetchDrivers();
        } catch (err) {
            setFormError(err.message);
        }
    };

    return (
        <div className="page">
            <div className="page-title">
                <h1>{suspensionsOnly ? 'Suspended drivers' : 'Drivers'}</h1>
                {!suspensionsOnly && (
                    <button className="button" onClick={() => setShowForm(!showForm)}>
                        {showForm ? 'Close form' : 'Add driver'}
                    </button>
                )}
            </div>

            {error && <p role="alert" className="error">{error}</p>}

            {showForm && (
                <div className="box">
                    <h2>New driver</h2>
                    {formError && <p role="alert" className="error">{formError}</p>}
                    <form className="driver-form" onSubmit={handleRegister}>
                        <label className="field">
                            Full name
                            <input
                                className="input" type="text" required value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </label>
                        <label className="field">
                            Email
                            <input
                                className="input" type="email" required value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            />
                        </label>
                        <label className="field">
                            Password (at least 6 characters)
                            <input
                                className="input" type="password" required value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            />
                        </label>
                        <label className="field">
                            Phone number
                            <input
                                className="input" type="text" required value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                            />
                        </label>
                        <label className="field">
                            License number
                            <input
                                className="input" type="text" required value={formData.license}
                                onChange={(e) => setFormData({ ...formData, license: e.target.value })}
                            />
                        </label>
                        <label className="field">
                            Vehicle number
                            <input
                                className="input" type="text" required value={formData.vehiclePlate}
                                onChange={(e) => setFormData({ ...formData, vehiclePlate: e.target.value })}
                            />
                        </label>
                        <div>
                            <button type="submit" className="button">Save driver</button>
                        </div>
                    </form>
                </div>
            )}

            {drivers.length === 0 && <p className="muted">No drivers to show.</p>}
            {drivers.length > 0 && (
                <div className="table-container">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Contact</th>
                                <th>Vehicle and license</th>
                                <th>Firebase UID</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {drivers.map((driver) => (
                                <tr key={driver._id}>
                                    <td>{driver.name}</td>
                                    <td>
                                        {driver.email}
                                        <div className="small muted">{driver.phone || 'No phone'}</div>
                                    </td>
                                    <td>
                                        {driver.campusId || 'No vehicle'}
                                        <div className="small muted">{driver.license || 'No license'}</div>
                                    </td>
                                    <td className="user-id muted">{driver.firebaseUid}</td>
                                    <td className={driver.isActive ? '' : 'error'}>{driver.isActive ? 'Active' : 'Suspended'}</td>
                                    <td>
                                        <button className="button-small" onClick={() => toggleSuspend(driver._id)}>
                                            {driver.isActive ? 'Suspend' : 'Reactivate'}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
