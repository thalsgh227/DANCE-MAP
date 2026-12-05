
import { useState } from "react";

const API_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

function AdminLogin({ onLoginSuccess, onCancel }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/admin/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "로그인에 실패했습니다."
        );
      }

      if (!data.access_token) {
        throw new Error("인증 토큰을 받지 못했습니다.");
      }

      onLoginSuccess(data.access_token);
    } catch (err) {
      setError(
        err.message || "서버와 통신할 수 없습니다."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-container">
      <form
        className="admin-login-form"
        onSubmit={handleSubmit}
      >
        <div className="admin-login-header">
          <span className="admin-login-label">
            DANCE MAP
          </span>

          <h2>관리자 로그인</h2>

          <p>
            관리자 계정으로 로그인해 주세요.
          </p>
        </div>

        <div className="admin-login-field">
          <label htmlFor="admin-username">
            아이디
          </label>

          <input
            id="admin-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="관리자 아이디"
            autoComplete="username"
            required
          />
        </div>

        <div className="admin-login-field">
          <label htmlFor="admin-password">
            비밀번호
          </label>

          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="관리자 비밀번호"
            autoComplete="current-password"
            required
          />
        </div>

        {error && (
          <p className="admin-login-error">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="admin-login-submit"
          disabled={loading}
        >
          {loading ? "로그인 중..." : "로그인"}
        </button>

        <button
          type="button"
          className="admin-login-cancel"
          onClick={onCancel}
          disabled={loading}
        >
          돌아가기
        </button>
      </form>
    </div>
  );
}

export default AdminLogin;
