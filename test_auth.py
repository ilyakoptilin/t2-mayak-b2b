from auth import Employee, create_session, read_session, verify_credentials


def test_signed_session_round_trip(monkeypatch):
    monkeypatch.setenv("MAYAK_SESSION_SECRET", "test-secret-with-enough-entropy")
    employee = Employee(username="employee", display_name="Сотрудник Т2")

    restored = read_session(create_session(employee))

    assert restored == employee


def test_session_rejects_tampering(monkeypatch):
    monkeypatch.setenv("MAYAK_SESSION_SECRET", "test-secret-with-enough-entropy")
    token = create_session(Employee(username="employee", display_name="Сотрудник Т2"))

    assert read_session(token + "changed") is None


def test_plain_password_credentials(monkeypatch):
    monkeypatch.setenv("MAYAK_AUTH_USERNAME", "employee")
    monkeypatch.setenv("MAYAK_AUTH_PASSWORD", "strong-local-password")
    monkeypatch.delenv("MAYAK_AUTH_PASSWORD_HASH", raising=False)

    assert verify_credentials("employee", "strong-local-password") is True
    assert verify_credentials("employee", "wrong-password") is False
