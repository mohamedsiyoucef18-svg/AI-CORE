# AI Tech Hub - Full-Stack Setup 🚀

The AI Tech Hub has been migrated from a `localStorage` prototype to a robust full-stack application with a Python Flask backend and a persistent SQLite database.

## 🛠 Prerequisites

- **Python 3.8+**
- **pip** (Python package manager)

## 🚀 Getting Started

Follow these steps to set up and run the application:

### 1. Install Dependencies
Open your terminal in the project root and run:
```bash
pip install flask flask-sqlalchemy flask-jwt-extended flask-cors flask-bcrypt werkzeug
```
*(Or use `pip install -r backend/requirements.txt` if available)*

### 2. Initialize the Database
Run the seed script to create the database and populate it with initial data (default users and products):
```bash
python backend/data_seed.py
```

### 3. Start the Backend Server
Start the Flask API:
```bash
python backend/app.py
```
The server will start at `http://127.0.0.1:5000`.

### 4. Launch the Frontend
Since the application now uses modules and API calls, you **must** serve the frontend using a local web server.

If you have VS Code, use **Live Server**. 
Alternatively, run another terminal in the root and use Python's built-in server:
```bash
python -m http.server 8000
```
Then navigate to `http://localhost:8000`.

---

## 🔐 Default Administrative Accounts

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@site.com` | `password123` | Full Access + User Management |
| **Editor** | `editor@site.com` | `password123` | Product CRUD only |
| **Viewer** | `viewer@site.com` | `password123` | Read-only |

## 📂 Project Structure
- **/backend**: Flask API, Database models, and SQLite DB.
- **/admin**: Administrative dashboard pages (refactored for Async).
- **/js**: Core logic (`api.js` for fetches, `auth.js` for security).
- **/css**: Premium dark-themed styles.
