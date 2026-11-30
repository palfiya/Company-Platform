"use client";

import { useEffect, useState } from "react";
import { ArrowRight, X } from "lucide-react";

export type StudentPreferences = {
  university: string | null;
  degree: string | null;
  graduationYear: number | null;
  preferredRoles: string[];
  preferredCities: string[];
};

export function ProfileDialog({ profile, onClose, onSaved }: {
  profile: StudentPreferences;
  onClose: () => void;
  onSaved: (profile: StudentPreferences) => void;
}) {
  const [university, setUniversity] = useState(profile.university ?? "");
  const [degree, setDegree] = useState(profile.degree ?? "");
  const [graduationYear, setGraduationYear] = useState(profile.graduationYear?.toString() ?? "");
  const [roles, setRoles] = useState(profile.preferredRoles.join(", "));
  const [cities, setCities] = useState(profile.preferredCities.join(", "));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const list = (value: string) => [...new Set(value.split(",").map(item => item.trim()).filter(Boolean))].slice(0, 8);
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          university: university.trim() || null,
          degree: degree.trim() || null,
          graduationYear: graduationYear ? Number(graduationYear) : null,
          preferredRoles: list(roles),
          preferredCities: list(cities)
        })
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: string } | null;
        setError(result?.error ?? "Could not save your preferences. Try again.");
        return;
      }
      const result = await response.json() as { data: StudentPreferences };
      onSaved(result.data);
    } catch {
      setError("Could not reach your workspace. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return <div className="detail-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="detail-panel profile-panel" role="dialog" aria-modal="true" aria-labelledby="profile-title">
      <button className="detail-close" onClick={onClose} aria-label="Close preferences"><X size={15}/></button>
      <div className="eyebrow"><span className="live-dot"/> YOUR PROFILE</div>
      <h2 id="profile-title" className="serif" style={{fontSize:30,fontWeight:500,margin:"18px 0 8px"}}>Make this feel like yours.</h2>
      <p style={{fontSize:11,color:"#78837b",lineHeight:1.7,margin:"0 0 22px"}}>Your interests help rank relevant openings and make the workspace more useful. These details stay private to your account.</p>
      <form onSubmit={submit} className="profile-form">
        <label>University<input maxLength={160} value={university} onChange={event => setUniversity(event.target.value)} placeholder="Your university"/></label>
        <div className="profile-form-row"><label>Degree<input maxLength={120} value={degree} onChange={event => setDegree(event.target.value)} placeholder="B.Tech Computer Science"/></label><label>Graduation year<input type="number" min={2020} max={2045} value={graduationYear} onChange={event => setGraduationYear(event.target.value)} placeholder="2027"/></label></div>
        <label>Roles you’re interested in<input maxLength={400} value={roles} onChange={event => setRoles(event.target.value)} placeholder="Product, Software Engineering, Data"/><small>Separate interests with commas.</small></label>
        <label>Preferred locations<input maxLength={400} value={cities} onChange={event => setCities(event.target.value)} placeholder="Bengaluru, Mumbai, Remote"/><small>Separate locations with commas.</small></label>
        {error && <p role="alert" style={{fontSize:10,color:"#a23c35",margin:0}}>{error}</p>}
        <div className="detail-actions"><button className="button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save preferences"} <ArrowRight size={12}/></button><button type="button" className="button-light" onClick={onClose}>Cancel</button></div>
      </form>
    </section>
  </div>;
}
