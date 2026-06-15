# BigQuery Release Notes Explorer Dashboard 📊

[![Python Version](https://img.shields.io/badge/python-3.14%2B-blue.svg)](https://www.python.org/)
[![Flask Version](https://img.shields.io/badge/flask-3.1%2B-green.svg)](https://flask.palletsprojects.com/)
[![License](https://img.shields.io/badge/license-MIT-purple.svg)](#license)

A premium, interactive web dashboard built with **Python Flask** and vanilla frontend technologies (**HTML5**, **CSS3**, **JavaScript**) that fetches, parses, and styles Google Cloud's BigQuery release notes. It features quick client-side search, category filters, dual layout toggles, and a custom tweet composer equipped with character validation.

---

## 🚀 Key Features

* **Real-time Feed Fetching**: Downloads and parses the live XML/Atom release notes feed from Google Cloud platform.
* **Granular Updates Decomposition**: Smart parser separates unified daily entries into individual, categorized cards (`Feature`, `Change`, `Breaking`, `Announcement`, `Issue`).
* **Visual Excellence**: Dark-themed user interface styled with premium Google Fonts (*Outfit* for headings, *Inter* for body, and *JetBrains Mono* for code highlights) alongside responsive layouts.
* **Dual Display Layouts**:
  * **Timeline View**: A left-aligned vertical tree mapping releases day-by-day.
  * **Grid View**: A flexible multi-column grid prioritizing rapid scanning.
* **Smart Client Search & Filters**: Search title, date, or body in real-time, accompanied by tabs counting items per category.
* **Tweet Composer Modal**:
  * Highlight any release note and click to open a draft composer.
  * Three custom format templates: **Standard**, **Alert 🚀**, and **Minimal**.
  * **Automated Character Capping**: Accounts for Twitter's 23-character URL standard, cleanly truncating text at word boundaries to fit exactly under the 280-character limit.
  * Dynamic progress ring indicator that warns when approaching or exceeding limits.
* **Caching Layer**: Stores parsed data in-memory for 5 minutes to reduce API latencies, with a manual refresh override.

---

## 📁 File Structure

```text
bq-releases-notes/
├── .gitignore            # Excludes virtual environments and system caches
├── app.py                # Flask server, RSS parser, & cache manager
├── README.md             # Project documentation (this file)
├── templates/
│   └── index.html        # HTML layout, SVG icons, and Tweet modal
└── static/
    ├── css/
    │   └── styles.css    # Premium CSS styles, animations, and dark mode tokens
    └── js/
        └── app.js        # State manager, filters, template text, & Twitter intent
```

---

## 🛠️ Quick Start

### Prerequisites
* Python 3.10 or higher
* Git

### 1. Clone & Navigate
```bash
git clone https://github.com/Sreehita-here/Sree-event-talks-app.git
cd Sree-event-talks-app
```

### 2. Set Up Virtual Environment
On Windows (PowerShell):
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```
On macOS/Linux:
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Install Dependencies
```bash
pip install Flask requests
```

### 4. Run the Server
```bash
python app.py
```
The server will start at: **`http://127.0.0.1:5000`**

---

## 🔒 License

This project is licensed under the MIT License. See the local project headers for details.
