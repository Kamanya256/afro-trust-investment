import getpass
import requests

BASE_URL = "http://127.0.0.1:5000"

print("\nAFRO TRUST INVESTMENTS")
print("CUSTOMER AUTHENTICATION TEST")
print("=" * 55)

email = input("Customer email: ").strip()
password = getpass.getpass("Customer password: ")

try:
    response = requests.post(
        f"{BASE_URL}/api/auth/login",
        json={
            "email": email,
            "password": password,
        },
        timeout=30,
    )

    print("\nHTTP Status:", response.status_code)

    if response.status_code == 200:
        data = response.json()

        if data.get("access_token"):
            print("SUCCESS: Authentication completed.")
            print("Access token received securely.")
            print("Token will not be displayed.")
        else:
            print("WARNING: No access token returned.")

    else:
        print("Authentication failed.")

        try:
            print("Error:", response.json().get("detail", "Unknown error"))
        except ValueError:
            print("Server returned a non-JSON error response.")

except requests.RequestException as exc:
    print("Connection error:", exc)
