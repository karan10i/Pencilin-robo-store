"""Settings, all read from the environment (.env)."""
import os
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

GB = 1_000_000_000
BACKEND = Path(__file__).resolve().parents[2]


def need(name: str, length: int = 1) -> str:
    value = os.environ.get(name, "")
    if len(value) < length:
        sys.exit(f"{name} must have at least {length} characters. Set it in .env")
    return value


APP_NAME = os.environ.get("APP_NAME", "Pikauvent")
# The address people open, used for the links in mails.
SITE_URL = os.environ.get("SITE_URL", "http://localhost:8000").rstrip("/")
LOCAL = urlsplit(SITE_URL).hostname in ("localhost", "127.0.0.1")

# What you sign in with to see /admin. No mail goes to this address.
ADMIN_EMAIL = need("ADMIN_EMAIL").strip().lower()
ADMIN_PASSWORD = need("ADMIN_PASSWORD", 10)

# Each approved customer gets PLAN_GB, as long as all of them together fit in POOL_GB.
PLAN_GB = float(os.environ.get("PLAN_GB", "4"))
POOL_GB = float(os.environ.get("POOL_GB", "8"))

# What customers may upload. Add types here to open up more of the app.
ALLOWED_TYPES = [".pdf", ".doc", ".docx"]

# Cloudflare refuses larger uploads on its free plan (100 MB), so say it clearly before that.
MAX_UPLOAD_MB = int(os.environ.get("MAX_UPLOAD_MB", "95"))

# Without activity for this long, people are signed out.
IDLE_SECONDS = int(os.environ.get("IDLE_MINUTES", "10")) * 60

# Accounts live here. Back this folder up.
DATA_DIR = Path(os.environ.get("DATA_DIR", BACKEND / "data"))
LOG_DIR = Path(os.environ.get("LOG_DIR", BACKEND / "logs"))
# Converted previews are readable copies of customers' files. On a server the temporary folder
# must be in memory, so they never reach the disk (compose.yaml does that).
CACHE_DIR = Path(tempfile.gettempdir()) / "pikauvent-previews"
CACHE_BYTES = int(os.environ.get("CACHE_MB", "200")) * 1_000_000
# The built pages (npm run build).
PAGES_DIR = Path(os.environ.get("PAGES_DIR", BACKEND.parent / "frontend" / "dist"))

# "mock" keeps files in a folder, not encrypted, and starts with samples. "sftpgo" is the real storage.
STORAGE_MODE = os.environ.get("STORAGE_MODE", "mock")
if STORAGE_MODE == "mock" and not LOCAL:
    sys.exit("STORAGE_MODE=mock doesn't encrypt files. On a real site, set STORAGE_MODE=sftpgo.")
SFTPGO_URL = os.environ.get("SFTPGO_URL", "http://127.0.0.1:8080").rstrip("/")
# Every customer's key is made from this one. Losing it means losing every file.
ENCRYPTION_KEY = need("ENCRYPTION_KEY", 32) if STORAGE_MODE == "sftpgo" else ""

# With mock storage and no SMTP_HOST, mails go to a test inbox that anyone can open.
# The real storage always needs a real mail server.
SMTP_HOST = need("SMTP_HOST") if STORAGE_MODE == "sftpgo" else os.environ.get("SMTP_HOST", "")
TEST_MAIL = not SMTP_HOST
SMTP_PORT = int(os.environ.get("SMTP_PORT") or 587)
SMTP_SECURITY = os.environ.get("SMTP_SECURITY") or "starttls"      # starttls (587), ssl (465) or none
SMTP_USER = os.environ.get("SMTP_USER", "")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
MAIL_FROM = need("MAIL_FROM") if SMTP_HOST else ""

# Browsers send a "secure" cookie only over https.
COOKIE_SECURE = SITE_URL.startswith("https://")
