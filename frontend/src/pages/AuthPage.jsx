import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { HeartPulse, KeyRound, Stethoscope, UserPlus, Users } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { PB_URL } from "../lib/pb";

function getAuthErrorMessage(error) {
  if (error?.status === 0) {
    return `Cannot reach PocketBase at ${PB_URL}. Start the backend with "npm run dev:backend" from the project folder, then retry.`;
  }

  const fieldErrors = Object.entries(error?.response?.data || {})
    .filter(([, detail]) => typeof detail?.message === "string")
    .map(([field, detail]) => `${field}: ${detail.message}`);
  if (fieldErrors.length > 0) return fieldErrors.join(" ");

  const message = error?.response?.message || error?.message;
  return message && message !== "Something went wrong while processing your request."
    ? message
    : "Account creation failed. Check the email and password, or try signing in if this email is already registered.";
}

export default function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginDemo, loginPocketBase, signupPocketBase, linkCaregiverByCode, activePatient, pbConnected } = useApp();

  const initialAuthTab = location.state?.authTab === "signup" ? "signup" : "login";
  const [tab, setTab] = useState(initialAuthTab); // login | signup | link
  const [email, setEmail] = useState(initialAuthTab === "signup" ? "" : "patient.demo@medmate.local");
  const [password, setPassword] = useState(initialAuthTab === "signup" ? "" : "MedMateDemo123!");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("patient");
  const [inviteCode, setInviteCode] = useState("RAGH72MM");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (tab === "login") {
        await loginPocketBase(email, password);
      } else {
        await signupPocketBase({ name, email, password, role, phone });
      }
      navigate(role === "caregiver" ? "/caregiver" : "/patient");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLinkSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const ok = await linkCaregiverByCode(inviteCode);
    if (ok) navigate("/caregiver");
    else setError("Invite code not found. Try RAGH72MM or LAKS68MM in demo mode.");
  };

  return (
    <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-6 items-start">
      {/* Left: Instant Demo & QR Linking Info */}
      <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-600">
            Instant Evaluation
          </span>
          <h2 className="text-2xl font-display font-bold mt-1">One-Click Demo Accounts</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Explore all patient, caregiver, and doctor features immediately using fictional sample
            profiles — no signup required.
          </p>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => {
              loginDemo("patient");
              navigate("/patient");
            }}
            className="btn-elder w-full bg-teal-600 hover:bg-teal-700 text-white justify-start px-5"
          >
            <HeartPulse className="w-5 h-5" />
            Demo Patient: Raghavan Nair (72 yrs)
          </button>
          <button
            onClick={() => {
              loginDemo("caregiver");
              navigate("/caregiver");
            }}
            className="btn-elder w-full bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 text-white justify-start px-5"
          >
            <Users className="w-5 h-5" />
            Demo Caregiver: Ananya Nair (Daughter)
          </button>
          <button
            onClick={() => {
              loginDemo("doctor");
              navigate("/reports");
            }}
            className="btn-elder w-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white justify-start px-5"
          >
            <Stethoscope className="w-5 h-5 text-teal-600" />
            Demo Doctor (Read-Only Reports)
          </button>
        </div>

        {activePatient && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-4">
            <div className="p-2 bg-white rounded-xl border border-slate-200">
              <QRCodeSVG value={`MEDMATE:${activePatient.invite_code}`} size={84} />
            </div>
            <div className="text-sm">
              <div className="font-bold">Patient Invite Code & QR</div>
              <div className="font-mono text-lg font-extrabold text-teal-600 tracking-wider">
                {activePatient.invite_code}
              </div>
              <p className="text-xs text-slate-500">
                Caregivers scan this QR or enter the code to link safely.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Right: PocketBase Auth & Caregiver Link Form */}
      <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
        <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-sm font-bold">
          {[
            { id: "login", label: "Sign In" },
            { id: "signup", label: "Sign Up" },
            { id: "link", label: "Link Code" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setError("");
                if (t.id === "signup") {
                  setEmail("");
                  setPassword("");
                  setName("");
                  setRole("patient");
                }
              }}
              className={`flex-1 py-2 rounded-lg transition ${
                tab === t.id ? "bg-white dark:bg-slate-900 shadow text-teal-700 dark:text-teal-400" : "text-slate-500"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 flex items-center justify-between">
          <span>PocketBase Server Status:</span>
          <span className={`font-bold ${pbConnected ? "text-emerald-600" : "text-amber-600"}`}>
            {pbConnected ? "Connected (127.0.0.1:8090)" : "Not detected — Demo ready"}
          </span>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-sm">
            {error}
          </div>
        )}

        {tab === "signup" && (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Create a separate account for this patient. Use an email address as the username and
            choose a private password. Select “Patient (Elderly)” to create their patient profile.
          </p>
        )}

        {tab === "link" ? (
          <form onSubmit={handleLinkSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold mb-1">Enter Patient Invite Code</label>
              <input
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="e.g. RAGH72MM"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-mono uppercase text-lg"
                required
              />
            </div>
            <button type="submit" className="btn-elder w-full bg-teal-600 hover:bg-teal-700 text-white">
              <KeyRound className="w-5 h-5" />
              Link Caregiver to Patient
            </button>
          </form>
        ) : (
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {tab === "signup" && (
              <>
                <div>
                  <label className="block text-sm font-bold mb-1">Full Name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Raghavan Nair"
                    autoComplete="name"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-bold mb-1">Role</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full px-3 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="patient">Patient (Elderly)</option>
                      <option value="caregiver">Caregiver</option>
                      <option value="doctor">Doctor (Read-Only)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold mb-1">Phone (SMS)</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91..."
                      className="w-full px-3 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-bold mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete={tab === "signup" ? "email" : "username"}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={tab === "signup" ? "new-password" : "current-password"}
                minLength={tab === "signup" ? 8 : undefined}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                required
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-elder w-full bg-teal-600 hover:bg-teal-700 text-white"
            >
              <UserPlus className="w-5 h-5" />
              {busy ? "Connecting..." : tab === "login" ? "Sign In to PocketBase" : "Create Account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
