import getpass
import json
import urllib.request
import urllib.error

print("\nAFRO TRUST INVESTMENTS")
print("SUPER ADMIN AUTHENTICATION TEST\n")

email = input("Super admin email: ").strip()
password = getpass.getpass("Super admin password: ")

url = "http://127.0.0.1:5000/api/auth/login"

request = urllib.request.Request(
    url,
    data=json.dumps({
        "email": email,
        "password": password,
    }).encode("utf-8"),
    headers={"Content-Type": "application/json"},
    method="POST",
)

try:
    with urllib.request.urlopen(request, timeout=20) as response:
        result = json.load(response)

    print("\nPASS: Login request successful.")
    print("Response fields:", list(result.keys()))

    for key, value in result.items():
        if isinstance(value, dict):
            print(f"{key} fields:", list(value.keys()))

except urllib.error.HTTPError as exc:
    print("\nFAIL: Login request rejected.")
    print("HTTP status:", exc.code)

    try:
        error = json.loads(exc.read().decode("utf-8"))
        print("API error:", error.get("detail", "No detail provided"))
    except Exception:
        print("API error details unavailable.")

except Exception as exc:
    print("\nERROR:", type(exc).__name__, str(exc))
