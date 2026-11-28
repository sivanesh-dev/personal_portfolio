# Portfolio Admin — Firebase Auth + Firestore

A hosted editor for every section of the portfolio, backed by Firebase.

- **Admin URL:** `https://sivanesh.in/admin/` (or your hosting URL)
- **Public site:** `https://sivanesh.in/`
- **Authentication:** Firebase Auth (email/password)
- **Data store:** Cloud Firestore

Changes saved in the admin are written to Firestore and reflected on the
public portfolio immediately — no manual file export needed.

---

## Firebase Setup

### 1. Create a Firebase project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **Add project**, name it (e.g. `sivanesh-portfolio`)
3. Disable Google Analytics if you don't need it, then **Create project**

### 2. Enable Authentication

1. In the Firebase Console, go to **Build → Authentication**
2. Click **Get started**
3. Enable **Email/Password** sign-in method
4. Go to the **Users** tab and click **Add user**
5. Enter your admin email and a strong password

### 3. Create a Firestore database

1. Go to **Build → Firestore Database**
2. Click **Create database**
3. Choose **Start in production mode**
4. Select a region close to you
5. After creation, go to the **Rules** tab and set:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /portfolio/{document=**} {
      allow read: if true;
      allow write: if request.auth != null;
    }
  }
}
```

This allows anyone to read (public portfolio) but only authenticated users
can write (admin).

### 4. Register a web app

1. In **Project Settings → Your apps**, click the web icon (`</>`)
2. Register with a nickname (e.g. `portfolio`)
3. Copy the `firebaseConfig` object
4. Paste it into `firebase-config.js` in the repository root, replacing the
   placeholder values

### 5. Deploy

Push the updated code to your hosting (GitHub Pages, Cloudflare Pages, etc.).
The first time you open the admin and save, it seeds Firestore with the
existing `data/content.json` content.

---

## Editing content

| Tab | Controls |
| --- | --- |
| **Profile** | Eyebrow, name, role, bio, CV link, portrait |
| **Skills** | Add/remove/reorder groups and skills, icon path or URL per skill |
| **Projects** | Heading/subtitle, GitHub username, show all repos or hand-pick and order them |
| **Experience** | Job title, company, location, dates, current role, description |
| **Education** | Degree, field, institution, dates, in-progress flag, description |
| **Contact** | Email, phone, social links (label, Font Awesome icon class, URL) |

Experience and Education stay hidden on the public site until at least one
entry exists.

### Photos

The portrait is resized to at most `800px` and stored as a data URL in
Firestore. No separate image upload is needed.

---

## Local preview

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

- Public site: http://localhost:8000/
- Admin: http://localhost:8000/admin/
