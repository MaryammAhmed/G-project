# CyberGuard: How to Run the Project Locally

CyberGuard is an AI-powered, gamified cybersecurity education web app (English and Arabic). It has two parts that must both be running:

| Part | Folder | Technology | Address when running |
|---|---|---|---|
| Frontend (the game) | `Frontend/cyberguard-frontend` | Next.js / React | http://localhost:3000 |
| Backend (API) | `Backend` | Python, FastAPI | http://localhost:8000 |

The database (PostgreSQL on Neon) and the AI service (Groq) are cloud services, so an internet connection is needed.

## 1. Requirements (install once)

- **Visual Studio Code**
- **Python 3.10 or newer**
- **Node.js 20.9 or newer** (includes `npm`)

## 2. Open the project

1. Copy the project folder from the flash drive to the computer (for example to the Desktop).
2. Open **VS Code** and choose **File > Open Folder**, then select the project folder (graduation project folder) so all files are visible.
3. Open a terminal inside VS Code: **Terminal > New Terminal** (PowerShell).

Windows may block scripts. If the virtual environment will not activate, run this once in the same terminal:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
```

## 3. Run the Backend (Terminal 1)

From the project folder:

Create the virtual environment and install the backend packages once:

```powershell
cd Backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Then start the backend:

```powershell
uvicorn main:app --reload --port 8000
```

The backend is ready when the terminal shows `Uvicorn running on http://127.0.0.1:8000`.
Interactive API documentation is available at http://localhost:8000/docs (local only: it is switched off on Vercel).

## 4. Run the Frontend (Terminal 2)

Open a second terminal (**Terminal > New Terminal**) and run, from the project folder:

```powershell
cd Frontend/cyberguard-frontend
npm install
npm run dev
```

`npm install` is only needed the first time. When the terminal shows the local address, open **http://localhost:3000** in a browser (Chrome recommended).

## 5. Using the app

1. Click **Register** and create an account, or **Sign In**. A one-time code is emailed for login.
2. Choose **Play Now** to open the map: five realms (Locked Out, Phished, Manipulated, OverShared, Breached) and the final takeover battle. Everything is open from the start.
3. Use the language button (English / Arabic) in the header; Arabic switches the layout to right-to-left.
4. Open **Chat** to talk to **Ask Cipher**, the AI mentor.
5. Open **Profile → My company** to create a company and share its join code, or to join one. Managers see who finished what and can download the report.
6. Choose **Work a shift** on the map (or **Try a work shift** on the home page, no account needed) for a simulated morning at a finance desk, with attacks hidden among ordinary work.
7. Finish all five realms to get a certificate with a link anyone can check.

## 6. Configuration (environment files)

Settings come from environment files:

- Copy `Backend/.env.example` to `Backend/.env` and fill in the values: `DATABASE_URL` (PostgreSQL/Neon address), `JWT_SECRET_KEY` (any long random string), `GROQ_API_KEY`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and `FRONTEND_ORIGINS` (e.g. `http://localhost:3000`).
- After changing the code, run `alembic upgrade head` inside `Backend` to update the database.
- The frontend defaults to the local backend at `http://localhost:8000`; set `NEXT_PUBLIC_API_URL` only if the backend runs somewhere else.

If the backend stops at start-up with a message that `JWT_SECRET_KEY` or `DATABASE_URL` is required, the `.env` file is missing or incomplete.

## 7. Running the tests (optional)

Backend (virtual environment active, inside `Backend`):

```powershell
python -m pytest
```

Frontend end-to-end tests (backend and frontend running, inside `Frontend/cyberguard-frontend`):

```powershell
npx playwright test --reporter=list
```

## 8. Putting it online (Vercel)

Make **two** Vercel projects from this repository, both using the `v2` branch, and a **new** Neon database, so the submitted version keeps its own.

1. **Neon:** create a new project and copy its *pooled* connection string.
2. **Prepare the database** from your computer: put that string in `Backend/.env` as `DATABASE_URL`, then inside `Backend` run `alembic upgrade head`. For an admin account, fill in the `ADMIN_` values and run `python create_admin.py`.
3. **Backend project:** Add New → Project → this repository. Root Directory: `Backend`. Add the variables from `Backend/.env.example` (not the `ADMIN_` ones), with a new `JWT_SECRET_KEY`. Vercel finds `main.py` by itself.
4. **Frontend project:** the same repository again. Root Directory: `Frontend/cyberguard-frontend`. Set `NEXT_PUBLIC_API_URL` to the backend's address.
5. In the backend project, set `FRONTEND_ORIGINS` to the frontend's address, without a slash at the end, and redeploy.
6. In both projects, open Settings → Environments → Production → Branch Tracking, set the branch to `v2`, then redeploy. Otherwise Vercel publishes `main`.
7. Check `https://<backend address>/api/health`, then register an account on the site.

Vercel's [terms](https://vercel.com/legal/terms) allow the free Hobby plan only for personal or non-commercial use. Move to a paid plan before charging companies.

## 9. Stopping the project

Press `Ctrl + C` in each terminal to stop the backend and the frontend.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Activate.ps1 cannot be loaded` | Run the `Set-ExecutionPolicy` command in section 2. |
| `uvicorn` not found | Activate the virtual environment first (section 3), then run `pip install -r requirements.txt`. |
| VS Code shows many Problems / "Cannot find module" errors on first open | Expected before dependencies are installed. Run `npm install` in the frontend folder and create the `.venv` + `pip install -r requirements.txt` in the backend folder (sections 3–4), then reload the VS Code window. |
| Page loads but sign-in or chat fails | Check the backend terminal is running on port 8000 and the internet is connected. |
| Port already in use | Close the other program, or stop the old terminal with `Ctrl + C`. |
