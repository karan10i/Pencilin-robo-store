"""Gives the web app its own SFTPGo login, which can only add and change customers.

Run once, before the first start: python -m app.setup_sftpgo
Needs SFTPGO_ADMIN_PASSWORD. The web app itself never gets that one.
"""
import os
import sys
import time

import httpx

from .core import config
from .storage.sftpgo import APP_ADMIN, app_admin_password


def main():
    admin = (os.environ.get("SFTPGO_ADMIN", "admin"), config.need("SFTPGO_ADMIN_PASSWORD"))
    with httpx.Client(base_url=config.SFTPGO_URL + "/api/v2", trust_env=False, timeout=30) as http:
        for _ in range(60):
            try:
                r = http.get("/token", auth=admin)
                break
            except httpx.TransportError:
                time.sleep(1)
        else:
            sys.exit(f"The storage at {config.SFTPGO_URL} isn't answering.")
        if r.status_code != 200:
            sys.exit("The storage refused the admin login. Check SFTPGO_ADMIN_PASSWORD.")
        http.headers["Authorization"] = "Bearer " + r.json()["access_token"]
        login = {"username": APP_ADMIN, "password": app_admin_password(), "status": 1,
                 "permissions": ["add_users", "edit_users", "view_users"]}
        exists = http.get(f"/admins/{APP_ADMIN}").status_code == 200
        r = http.put(f"/admins/{APP_ADMIN}", json=login) if exists else http.post("/admins", json=login)
        if r.status_code not in (200, 201):
            sys.exit(f"The storage refused the login: {r.status_code} {r.text[:300]}")
    print("The storage is ready for the web app.")


if __name__ == "__main__":
    main()
