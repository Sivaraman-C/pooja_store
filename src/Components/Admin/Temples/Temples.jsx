import React, { useEffect, useState } from "react";
import API_URL, { bypassHeaders } from "../../../apiConfig";
import "./Temples.css";

const emptyTemple = {
  name: "",
  state: "",
  city: "",
  deity: "",
  address: "",
  details: "",
  status: "pending",
};

const parseResponse = async (response) => {
  const responseBody = await response.text();

  try {
    return responseBody ? JSON.parse(responseBody) : {};
  } catch {
    throw new Error(`The server returned an invalid response (HTTP ${response.status}).`);
  }
};

const Temples = () => {
  const [userRole] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null")?.role || "";
    } catch {
      return "";
    }
  });
  const [temples, setTemples] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingTemple, setEditingTemple] = useState(null);
  const [form, setForm] = useState(emptyTemple);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    const loadTemples = async () => {
      try {
        const response = await fetch(`${API_URL}/api/temples/admin`, {
          headers: { "x-user-role": userRole, ...bypassHeaders },
        });
        const data = await parseResponse(response);

        if (!response.ok) {
          throw new Error(data.message || "Unable to load temples.");
        }

        if (active) setTemples(data.temples);
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load temples.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadTemples();
    return () => {
      active = false;
    };
  }, [userRole]);

  const requestHeaders = {
    "Content-Type": "application/json",
    "x-user-role": userRole,
    ...bypassHeaders,
  };

  const startEditing = (temple) => {
    setEditingTemple(temple);
    setForm({
      name: temple.name || "",
      state: temple.state || "",
      city: temple.city || "",
      deity: temple.deity || "",
      address: temple.address || "",
      details: temple.details || "",
      status: temple.status || "pending",
    });
    setError("");
  };

  const closeEditor = () => {
    if (saving) return;
    setEditingTemple(null);
    setForm(emptyTemple);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!editingTemple) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/temples/${editingTemple.id}`, {
        method: "PUT",
        headers: requestHeaders,
        body: JSON.stringify(form),
      });
      const data = await parseResponse(response);

      if (!response.ok) throw new Error(data.message || "Unable to update temple.");

      setTemples((current) => current.map((temple) => (
        temple.id === editingTemple.id ? { ...temple, ...form } : temple
      )));
      closeEditor();
    } catch (saveError) {
      setError(saveError.message || "Unable to update temple.");
    } finally {
      setSaving(false);
    }
  };

  const deleteTemple = async (temple) => {
    if (!window.confirm(`Delete "${temple.name}"? This cannot be undone.`)) return;

    setError("");

    try {
      const response = await fetch(`${API_URL}/api/temples/${temple.id}`, {
        method: "DELETE",
        headers: requestHeaders,
      });
      const data = await parseResponse(response);

      if (!response.ok) throw new Error(data.message || "Unable to delete temple.");

      setTemples((current) => current.filter((item) => item.id !== temple.id));
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete temple.");
    }
  };

  return (
    <section className="admin-temples">
      <header className="admin-temples-heading">
        <div>
          <p>DIRECTORY MANAGEMENT</p>
          <h1>Temples</h1>
          <span>Edit temple details, review suggestions, or remove listings.</span>
        </div>
        <div className="admin-temple-count">{temples.length} listings</div>
      </header>

      {error && <div className="admin-temple-alert" role="alert">{error}</div>}

      <div className="admin-temple-table-card">
        {loading ? (
          <div className="admin-temple-empty">Loading temples…</div>
        ) : temples.length === 0 ? (
          <div className="admin-temple-empty">
            <h2>No temple suggestions yet</h2>
            <p>Submitted temples will appear here for management.</p>
          </div>
        ) : (
          <div className="admin-temple-table-scroll">
            <table className="admin-temple-table">
              <thead>
                <tr>
                  <th>Temple</th>
                  <th>Location</th>
                  <th>Submitted by</th>
                  <th>Status</th>
                  <th>Added</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {temples.map((temple) => (
                  <tr key={temple.id}>
                    <td>
                      <strong>{temple.name}</strong>
                      <small>{temple.deity || "Deity not specified"}</small>
                    </td>
                    <td>{[temple.city, temple.state].filter(Boolean).join(", ")}</td>
                    <td>
                      <strong>{temple.fullName}</strong>
                      <small>{temple.phone} · {temple.submitterType === "temple_management" ? "Temple Management" : "Devotee"}</small>
                    </td>
                    <td><span className={`admin-temple-status status-${temple.status}`}>{temple.status}</span></td>
                    <td>{temple.createdAt ? new Date(temple.createdAt).toLocaleDateString() : "—"}</td>
                    <td>
                      <div className="admin-temple-actions">
                        <button type="button" onClick={() => startEditing(temple)}>Edit</button>
                        <button type="button" className="delete" onClick={() => deleteTemple(temple)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingTemple && (
        <div
          className="admin-temple-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEditor();
          }}
        >
          <section className="admin-temple-modal" role="dialog" aria-modal="true" aria-labelledby="admin-temple-modal-title">
            <header>
              <div>
                <p>DIRECTORY MANAGEMENT</p>
                <h2 id="admin-temple-modal-title">Edit temple</h2>
              </div>
              <button type="button" onClick={closeEditor} aria-label="Close edit form" disabled={saving}>×</button>
            </header>
            <form onSubmit={handleSubmit}>
              <div className="admin-temple-form-grid">
                <label className="wide">
                  Temple name *
                  <input name="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength="200" required />
                </label>
                <label>
                  City *
                  <input name="city" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} maxLength="100" required />
                </label>
                <label>
                  State *
                  <input name="state" value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} maxLength="100" required />
                </label>
                <label>
                  Deity
                  <input name="deity" value={form.deity} onChange={(event) => setForm({ ...form, deity: event.target.value })} maxLength="150" />
                </label>
                <label>
                  Status
                  <select name="status" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                    <option value="pending">Pending</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </label>
                <label className="wide">
                  Temple address
                  <textarea name="address" rows="2" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} maxLength="500" />
                </label>
                <label className="wide">
                  About this temple
                  <textarea name="details" rows="4" value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} maxLength="2000" />
                </label>
              </div>
              <footer>
                <button type="button" className="secondary" onClick={closeEditor} disabled={saving}>Cancel</button>
                <button type="submit" className="primary" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
};

export default Temples;
