# Owner setup — 3 steps (≈15 minutes)

Do steps 1 and 2 while signed in to Google as **dataongole@gmail.com** (so that account owns the database, the Drive folders and the backend).

---

## Step 1 — Firebase (sign-in + database)

1. Open <https://console.firebase.google.com> → **Create a project** → name it `rgukt-ongole-labs` → Google Analytics **off** → **Create**.
   *(Use a new project — do not reuse the ROSMS project, its rules would be replaced.)*
2. **Build → Authentication → Get started → Sign-in method → Google → Enable** → choose a support email → **Save**.
   Then **Authentication → Settings → Authorized domains → Add domain** → `chan424.github.io` (add your custom domain later too, if any).
3. **Build → Firestore Database → Create database** → *Standard edition*, location **asia-south1 (Mumbai)** → *Start in production mode* → **Create**.
4. **Firestore → Rules** → replace everything with the contents of [`firestore.rules`](firestore.rules) → **Publish**.
5. **Project settings (gear) → General → Your apps → Web `</>`** → nickname `RGUKT Ongole Labs` → **Register app**. Keep the `firebaseConfig` values (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId) for step 3.
6. **Project settings → Service accounts → Generate new private key** → a `.json` file downloads. Keep it private (needed in step 2 only; never upload it to GitHub).

## Step 2 — Apps Script backend (Drive + secure grading)

1. Open <https://script.google.com> → **New project** → rename it `RGUKT Ongole Labs backend`.
2. **Project settings (gear)** → tick **Show "appsscript.json" manifest file in editor**. Back in **Editor**, open `appsscript.json` and replace it with [`apps-script/appsscript.json`](apps-script/appsscript.json).
3. Open `Code.gs`, delete everything and paste the whole of [`apps-script/Code.gs`](apps-script/Code.gs) → **Save**.
4. **Project settings → Script properties → Add script property** (one each):

   | Property | Value |
   | --- | --- |
   | `FIREBASE_API_KEY` | `apiKey` from step 1.5 |
   | `FIREBASE_PROJECT_ID` | `projectId` from step 1.5 |
   | `FIREBASE_SERVICE_ACCOUNT` | open the JSON from step 1.6 in Notepad and paste its **entire** contents |
   | `GEMINI_API_KEY` *(optional, free)* | create at <https://aistudio.google.com/apikey> — turns on Gemini AI grading; without it the built-in analyzer grades |

5. In the editor choose the function **`selfTest`** → **Run** → **Review permissions** → choose dataongole@gmail.com → *Advanced → Go to project* → **Allow**. The log should show `"firestore":true`.
6. **Deploy → New deployment → Select type: Web app** → *Execute as:* **Me (dataongole@gmail.com)** · *Who has access:* **Anyone** → **Deploy** → copy the **Web app URL** (ends with `/exec`).
   *"Anyone" only lets browsers reach the script; every call is rejected unless it carries a valid RGUKT Ongole sign-in token.*
   After changing `Code.gs` later: **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy** (the URL stays the same).

## Step 3 — Connect the website (GitHub)

1. Open <https://github.com/chan424/rgukt-ongole-labs/settings/variables/actions> → **New repository variable** for each:

   | Name | Value |
   | --- | --- |
   | `VITE_FIREBASE_API_KEY` | apiKey |
   | `VITE_FIREBASE_AUTH_DOMAIN` | authDomain (e.g. `rgukt-ongole-labs.firebaseapp.com`) |
   | `VITE_FIREBASE_PROJECT_ID` | projectId |
   | `VITE_FIREBASE_STORAGE_BUCKET` | storageBucket |
   | `VITE_FIREBASE_MESSAGING_SENDER_ID` | messagingSenderId |
   | `VITE_FIREBASE_APP_ID` | appId |
   | `VITE_APPS_SCRIPT_URL` | the `/exec` URL from step 2.6 |

   *(Alternative: paste the same values into the `PASTED` object in [`src/firebaseConfig.ts`](src/firebaseConfig.ts) and commit. These web values are public by design — security comes from the rules and the backend.)*
2. Open **Actions → Test & deploy to GitHub Pages → Run workflow**. When it turns green (≈2 min) the site is live with sign-in.
3. If the site shows a 404: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `gh-pages` / `(root)` → Save**.

## Check it works

- Sign in as `ncs@rguktong.ac.in` → fill the faculty profile → **My exams → Create lab exam** → add a question → **Publish**.
- Open the home page in a private window: the exam is listed without login.
- Sign in with a student account → **Attempt exam** → submit an answer → marks appear instantly (with the backend) — the **Results** page shows it live for the exam admin.
- The faculty page shows the backend status chips: *Apps Script connected · Gemini AI grading · Firestore access OK*.

## Custom domain (optional)

Add the domain in **Settings → Pages → Custom domain**, add a repository variable `CUSTOM_DOMAIN` with the same value (so deploys keep it), and add the domain to Firebase **Authorized domains**.
