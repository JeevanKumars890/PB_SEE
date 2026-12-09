# MedMate – Medication Adherence Companion

> **Medical Disclaimer**: MedMate is an educational and medication-adherence support tool only. It does **not** provide medical advice, diagnosis, or treatment. OCR prescription extraction can contain errors and must always be manually verified before saving. Interaction warnings cover a basic reference dataset only — always consult a qualified doctor or pharmacist.

---

## 1. Problem & Solution
Elderly patients managing multiple prescriptions (polypharmacy) frequently miss evening doses, confuse look-alike tablets, or accidentally combine interacting drugs.

**MedMate** solves this with:
- **Elderly-First PWA UI**: Large touch targets, adjustable text scaling (100%–145%), high-contrast & dark themes, pill appearance visual IDs, and **Web Speech API** voice reminders + voice commands (*"I took my tablet"*).
- **Human-in-the-Loop Prescription OCR**: Client-side image preprocessing and multiple Tesseract page-layout passes, with a second binarized pass for uncertain scans. Side-by-side image review and mandatory manual confirmation help prevent OCR errors from being saved unnoticed.
- **40-Pair Drug Interaction Screening**: Instant severity badges (`mild` / `moderate` / `severe`) when adding medicines, plus a standalone checker and optional openFDA label lookup.
- **Editable Medicine Schedules**: Add or edit medicine details and configure individual 24-hour dose times. Schedule changes update reminder schedules while preserving completed dose history.
- **Automated Reminders (`pb_hooks` Cron)**: PocketBase generates daily dose logs, detects overdue doses, checks medicine expiry, and reminds patients and linked caregivers about appointments. External caregiver alerts require patient opt-in and respect configured quiet hours; in-app alerts remain available.
- **Refill & Portability Tools**: Stock estimates show approximate days remaining, low-stock thresholds can be configured, and patients can share or download a current medication-list PDF.
- **One-Click Demo Mode**: Evaluators/recruiters can explore the full Patient, Caregiver, and Doctor workflows immediately with strictly fictional sample profiles.

---

## 2. Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["React + Vite PWA (Mobile-First, Offline-Capable)"]
        PUI["Patient UI (Large Text, Voice, SOS)"]
        CUI["Caregiver & Doctor UI (Realtime Monitor, PDF Export)"]
        OCR["Canvas Preprocessing + Tesseract.js OCR"]
        IDB["Service Worker + IndexedDB Offline Queue"]
        PUI --> IDB
        CUI --> IDB
        PUI --> OCR
    end

    subgraph Backend["PocketBase Single-Binary Backend"]
        API["REST + Realtime SSE + RBAC API Rules"]
        HOOKS["pb_hooks (1-Min Cron, Interaction Hook, Audit Log)"]
        DB[("SQLite (14 Collections + 40 Interactions)")]
        FILES["Protected File Storage (Prescriptions & Pill Photos)"]
        API --> DB
        API --> FILES
        HOOKS --> DB
    end

    IDB <-->|"HTTPS / SSE"| API
    HOOKS -.->|"Optional Env Flags"| EXT["Web Push / SMTP Email / Twilio SMS"]
```

---

## 3. Quick Start (Local Development)

### Step 1: Install Frontend Dependencies
```bash
npm --prefix frontend install
```

### Step 2: Setup & Start PocketBase Backend
```bash
cp .env.example .env
npm run setup:pb      # Downloads PocketBase binary and applies schema + 40 interactions + demo seed
npm run dev:backend   # Starts PocketBase on http://127.0.0.1:8090
```

### Step 3: Start Frontend Dev Server
```bash
npm run dev:frontend  # Starts Vite PWA on http://localhost:5173
```

> **Instant Demo Tip**: Even without starting PocketBase, you can open `http://localhost:5173` and click **"Try Live Demo (No Signup)"** to test all features immediately!

---

## 4. PocketBase Collections & Security
- `users` (`patient`, `caregiver`, `doctor`, `admin` — hook prevents self-escalation to `admin`)
- `patients` (hook-synced `authorized_caregivers` & `authorized_viewers` for strict row-level isolation)
- `caregivers_links` (linked via 8-char invite code or QR via `POST /api/medmate/link-patient`)
- `prescriptions` (`protected: true` file field + optional WebCrypto AES-GCM encryption flag)
- `medicines`, `schedules`, `dose_logs` (unique `(schedule, local_date)` index)
- `appointments`, `interactions` (40 seeded drug-drug pairs), `notifications`, `symptoms`, `refills`, `audit_logs` (write-locked to `pb_hooks`), `push_subscriptions`.

---

## 5. Testing & Edge Cases
Run unit tests:
```bash
npm test
```
Tested edge cases include:
- Indian (`Tab. Glycomet 500mg 1-0-1 after food x 30 days`) and US (`Lisinopril 10 mg PO once daily #30`) prescription formats
- Header/noise line filtering (`Hospital Name`, `Signature`)
- Brand-to-generic normalization (`Ecosprin` → `aspirin`, `Glycomet` → `metformin`)
- Severe/moderate/mild interaction detection & mandatory doctor/pharmacist advice
- Voice command parsing (`taken`, `snooze`, `skip`, `sos`)
- OCR pass ranking prefers recognized medicine names over high-confidence non-prescription text
- Dose reminders preserve medicine names and dose values when spoken in English, Hindi, Kannada, or Tamil
- Blurry/low-contrast images via interactive contrast slider & binarization toggle in `Scan Rx`

---

## 6. Deployment
- **Docker / Fly.io**: Included `Dockerfile`, `docker-compose.yml`, and `fly.toml` build the Vite PWA into PocketBase's `pb_public/` and run everything as a single container on port `8090`:
  ```bash
  docker compose up --build
  ```

---

## 7. Live Demo Script (2-Minute Presentation)
1. Open Landing Page → Click **"Try Patient Demo"** → Show large-text dose cards, pill visual ID, and **Voice Command** / **Read Next Dose**.
2. Open **Scan Rx** → Click **"Load Indian Rx Sample"** → Show editable table, interaction warning (`Brufen` + `Ecosprin`), check manual verification, and save.
3. Open **Caregiver Dashboard** → Click **"Simulate Missed-Dose Escalation"** → Show live escalation alert feed & patient timeline.
4. Open **Reports** → Show Recharts adherence trends and click **"Export Doctor PDF Report"**.
5. Open **Settings** → Switch language (`हिन्दी` / `ಕನ್ನಡ` / `தமிழ்`), scale text to `130%`, toggle High Contrast, and export JSON data.

---

## 8. Screenshots Placeholders
- `[Screenshot 1: Patient Today's Doses & Voice Assistant]`
- `[Screenshot 2: Prescription OCR Editable Confirmation + Interaction Warning]`
- `[Screenshot 3: Caregiver Realtime Escalation Dashboard & Analytics PDF]`
