import getpass
import requests

BASE_URL = "http://127.0.0.1:5000"

COMMENT_ID = "2da035d4-37bc-4aac-9507-1add6664de33"

PRODUCT_ID = "b73c58ed-7830-4bbd-8f27-93ced69301a5"

print("\nAFRO TRUST INVESTMENTS")
print("SUPPLIER COMMENT RESPONSE TEST")
print("=" * 60)

email = input("Supplier email: ").strip()
password = getpass.getpass("Supplier password: ")

session = requests.Session()

try:
    login = session.post(
        f"{BASE_URL}/api/auth/login",
        json={
            "email": email,
            "password": password,
        },
        timeout=30,
    )

    print("\nLogin HTTP status:", login.status_code)

    if login.status_code != 200:
        raise SystemExit("Supplier login failed.")

    token = login.json().get("access_token")

    if not token:
        raise SystemExit("Access token missing.")

    session.headers.update({
        "Authorization": f"Bearer {token}",
    })

    response_text = (
        "Thank you for your feedback. "
        "We appreciate your interest in our products. "
        "Please contact us for product specifications, "
        "availability and quotations."
    )

    response = session.post(
        f"{BASE_URL}/api/marketplace/comments/{COMMENT_ID}/respond",
        json={"response": response_text},
        timeout=30,
    )

    print("Response submission HTTP status:", response.status_code)

    if response.status_code != 200:
        print("Error:", response.text[:500])
        raise SystemExit(1)

    result = response.json()

    print("Comment ID:", result.get("id"))
    print("Comment status:", result.get("status"))
    print("Supplier response:", result.get("provider_response"))

    assert result.get("provider_response") == response_text

    print("\nSUCCESS: Supplier response saved.")

    # Verify public visibility.
    public = session.get(
        f"{BASE_URL}/api/marketplace/comments/public",
        params={
            "target_type": "product",
            "target_id": PRODUCT_ID,
        },
        timeout=30,
    )

    print("\nPublic comments HTTP status:", public.status_code)

    if public.status_code != 200:
        raise SystemExit("Public comments request failed.")

    comments = public.json()

    matching = next(
        (
            comment
            for comment in comments
            if comment.get("id") == COMMENT_ID
        ),
        None,
    )

    if not matching:
        raise SystemExit("Approved comment not publicly visible.")

    if matching.get("provider_response") != response_text:
        raise SystemExit("Supplier response missing from public comment.")

    print("Public supplier response visible:", True)
    print("\nSUPPLIER RESPONSE TEST COMPLETED SUCCESSFULLY.")

except requests.RequestException as exc:
    print("Connection error:", exc)
    raise SystemExit(1)

finally:
    session.close()
