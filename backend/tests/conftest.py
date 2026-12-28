"""Settings for the tests. The same tests run against both storages.

  python -m pytest                          mock storage
  STORAGE_MODE=sftpgo python -m pytest      a real SFTPGo: set SFTPGO_URL and SFTPGO_ADMIN_PASSWORD too
"""
import os
import subprocess
import sys
import tempfile

import pytest

scratch = tempfile.tempdir = tempfile.mkdtemp()
os.environ.setdefault("STORAGE_MODE", "mock")
os.environ.update(ADMIN_EMAIL="Admin@Example.com", ADMIN_PASSWORD="admin horse battery", DATA_DIR=scratch,
                  PLAN_GB="0.02", POOL_GB="0.04", SMTP_HOST="", LOG_DIR=scratch + "/logs",
                  SITE_URL="https://localhost")
os.environ.setdefault("ENCRYPTION_KEY", "0123456789abcdef0123456789abcdef")
if os.environ["STORAGE_MODE"] == "sftpgo":
    os.environ.update(SMTP_HOST="mail.example", MAIL_FROM="no-reply@example.com")      # never used: see fresh()
    for _ in range(2):      # safe to repeat
        subprocess.run([sys.executable, "-m", "app.setup_sftpgo"], check=True)


@pytest.fixture(scope="session")
def client():
    from fastapi.testclient import TestClient      # after the settings above

    from app.main import app
    with TestClient(app, base_url="https://testserver", headers={"X-App": "1"}) as c:
        yield c
