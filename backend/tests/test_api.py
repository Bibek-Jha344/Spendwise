from datetime import date

from fastapi.testclient import TestClient

from app.config import settings


def create_user(client: TestClient, email: str) -> dict[str, str]:
    response = client.post(
        "/api/v1/auth/signup",
        json={"email": email, "password": "secure-password-123"},
    )
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_health_reports_database_readiness(client: TestClient):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert client.get("/api/v1/health/live").status_code == 200


def test_logout_clears_refresh_cookie(client: TestClient):
    response = client.post("/api/v1/auth/logout")
    assert response.status_code == 204
    assert 'refresh_token=""' in response.headers["set-cookie"]
    assert "Max-Age=0" in response.headers["set-cookie"]


def test_login_returns_access_token_and_refresh_cookie(client: TestClient):
    create_user(client, "login@example.com")

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "login@example.com", "password": "secure-password-123"},
    )

    assert response.status_code == 200
    assert response.json()["user"]["email"] == "login@example.com"
    assert response.json()["access_token"]
    assert "httponly" in response.headers["set-cookie"].lower()


def test_login_rejects_incorrect_password(client: TestClient):
    create_user(client, "login-failure@example.com")

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "login-failure@example.com", "password": "incorrect-password"},
    )

    assert response.status_code == 401
    assert response.json()["error"]["message"] == "Email or password is incorrect"


def test_signup_uses_configured_cross_site_refresh_cookie(client: TestClient, monkeypatch):
    monkeypatch.setattr(settings, "cookie_secure", True)
    monkeypatch.setattr(settings, "cookie_samesite", "none")

    response = client.post(
        "/api/v1/auth/signup",
        json={"email": "cross-site@example.com", "password": "secure-password-123"},
    )

    assert response.status_code == 201
    assert "secure" in response.headers["set-cookie"].lower()
    assert "samesite=none" in response.headers["set-cookie"].lower()


def test_expense_crud_is_scoped_to_authenticated_user(client: TestClient):
    owner_headers = create_user(client, "owner@example.com")
    other_headers = create_user(client, "other@example.com")
    payload = {
        "merchant": "Market",
        "category": "Food & Drink",
        "amount": "18.25",
        "expense_date": date.today().isoformat(),
    }

    created = client.post("/api/v1/expenses", headers=owner_headers, json=payload)
    assert created.status_code == 201
    expense_id = created.json()["id"]

    assert client.get("/api/v1/expenses", headers=other_headers).json() == []
    assert client.patch(
        f"/api/v1/expenses/{expense_id}",
        headers=other_headers,
        json={"amount": "25.00"},
    ).status_code == 404

    updated = client.patch(
        f"/api/v1/expenses/{expense_id}",
        headers=owner_headers,
        json={"amount": "25.00"},
    )
    assert updated.status_code == 200
    assert updated.json()["amount"] == "25.00"
    assert client.delete(f"/api/v1/expenses/{expense_id}", headers=owner_headers).status_code == 204
    assert client.delete(f"/api/v1/expenses/{expense_id}", headers=owner_headers).status_code == 404


def test_budget_create_update_conflict_and_delete(client: TestClient):
    headers = create_user(client, "budget@example.com")
    created = client.post(
        "/api/v1/budgets",
        headers=headers,
        json={"category": "Food & Drink", "monthly_limit": "500.00"},
    )
    assert created.status_code == 201
    budget_id = created.json()["id"]

    updated = client.patch(
        f"/api/v1/budgets/{budget_id}",
        headers=headers,
        json={"monthly_limit": "650.00"},
    )
    assert updated.status_code == 200
    assert updated.json()["monthly_limit"] == "650.00"

    other_budget = client.post(
        "/api/v1/budgets",
        headers=headers,
        json={"category": "Shopping", "monthly_limit": "300.00"},
    )
    assert other_budget.status_code == 201
    duplicate = client.post(
        "/api/v1/budgets",
        headers=headers,
        json={"category": "Food & Drink", "monthly_limit": "700.00"},
    )
    assert duplicate.status_code == 409
    category_conflict = client.patch(
        f"/api/v1/budgets/{budget_id}",
        headers=headers,
        json={"category": "Shopping"},
    )
    assert category_conflict.status_code == 409
    empty_update = client.patch(f"/api/v1/budgets/{budget_id}", headers=headers, json={})
    assert empty_update.status_code == 422
    assert client.delete(f"/api/v1/budgets/{budget_id}", headers=headers).status_code == 204
    assert client.delete(f"/api/v1/budgets/{other_budget.json()['id']}", headers=headers).status_code == 204
    assert client.get("/api/v1/budgets", headers=headers).json() == []


def test_profile_financials_drive_analytics_and_savings_rate(client: TestClient):
    headers = create_user(client, "finance@example.com")
    updated = client.patch(
        "/api/v1/profile/financials",
        headers=headers,
        json={"monthly_income": "4000.00", "current_balance": "1250.75"},
    )
    assert updated.status_code == 200
    assert updated.json() == {"monthly_income": "4000.00", "current_balance": "1250.75"}

    expense = client.post(
        "/api/v1/expenses",
        headers=headers,
        json={
            "merchant": "Grocer",
            "category": "Food & Drink",
            "amount": "1000.00",
            "expense_date": date.today().isoformat(),
        },
    )
    assert expense.status_code == 201

    analytics = client.get("/api/v1/analytics/summary", headers=headers)
    assert analytics.status_code == 200
    assert analytics.json()["monthly_income"] == "4000.00"
    assert analytics.json()["current_balance"] == "1250.75"
    assert analytics.json()["current_month_total"] == "1000.00"
    assert analytics.json()["savings_rate"] == 75


def test_analytics_without_income_returns_null_savings_rate(client: TestClient):
    headers = create_user(client, "new-user@example.com")
    response = client.get("/api/v1/analytics/summary", headers=headers)
    assert response.status_code == 200
    assert response.json()["savings_rate"] is None


def test_expense_search_and_pagination_are_server_side(client: TestClient):
    headers = create_user(client, "pagination@example.com")
    for index in range(8):
        response = client.post(
            "/api/v1/expenses",
            headers=headers,
            json={
                "merchant": f"Market {index}",
                "category": "Food & Drink" if index % 2 == 0 else "Shopping",
                "amount": "10.00",
                "expense_date": date.today().isoformat(),
            },
        )
        assert response.status_code == 201

    page = client.get(
        "/api/v1/expenses/page",
        headers=headers,
        params={"search": "market", "category": "Food & Drink", "skip": 1, "limit": 2},
    )
    assert page.status_code == 200
    assert page.json()["total"] == 4
    assert page.json()["skip"] == 1
    assert len(page.json()["items"]) == 2
    assert all(item["category"] == "Food & Drink" for item in page.json()["items"])


def test_password_validation_rejects_over_bcrypt_limit(client: TestClient):
    response = client.post(
        "/api/v1/auth/signup",
        json={"email": "long-password@example.com", "password": "é" * 40},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
