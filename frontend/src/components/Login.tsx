import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import PasswordInput from './PasswordInput';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка входа');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#0F172A',
      position: 'relative',
    }}>
      <button
        type="button"
        onClick={() => navigate('/')}
        style={{
          position: 'absolute',
          top: '1.5rem',
          left: '1.5rem',
          padding: '0.5rem 1rem',
          background: 'transparent',
          border: '1px solid #475569',
          borderRadius: '4px',
          color: '#CBD5E1',
          fontSize: '0.875rem',
          cursor: 'pointer',
        }}
      >
        ← Назад
      </button>
      <div style={{
        background: '#1E293B',
        padding: '2rem',
        borderRadius: '8px',
        border: '1px solid #334155',
        width: '100%',
        maxWidth: '400px',
      }}>
        <h1 style={{
          color: '#F8FAFC',
          fontSize: '1.5rem',
          marginBottom: '1.5rem',
          textAlign: 'center',
        }}>
          Вход в систему
        </h1>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{
              display: 'block',
              color: '#CBD5E1',
              marginBottom: '0.5rem',
              fontSize: '0.875rem',
            }}>
              Логин
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              disabled={loading}
              style={{
                width: '100%',
                padding: '0.75rem',
                background: '#0F172A',
                border: '1px solid #334155',
                borderRadius: '4px',
                color: '#F8FAFC',
                fontSize: '1rem',
              }}
            />
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{
              display: 'block',
              color: '#CBD5E1',
              marginBottom: '0.5rem',
              fontSize: '0.875rem',
            }}>
              Пароль
            </label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
              style={{
                padding: '0.75rem',
                background: '#0F172A',
                border: '1px solid #334155',
                borderRadius: '4px',
                color: '#F8FAFC',
                fontSize: '1rem',
              }}
            />
          </div>

          {error && (
            <div style={{
              padding: '0.75rem',
              background: '#7F1D1D',
              border: '1px solid #991B1B',
              borderRadius: '4px',
              color: '#FEE2E2',
              fontSize: '0.875rem',
              marginBottom: '1rem',
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '0.75rem',
              background: loading ? '#475569' : '#38BDF8',
              color: '#0F172A',
              border: 'none',
              borderRadius: '4px',
              fontSize: '1rem',
              fontWeight: '600',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Вход...' : 'Войти'}
          </button>

          <div style={{ marginTop: '1rem', textAlign: 'center' }}>
            <button
              type="button"
              onClick={() => navigate('/forgot-password')}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#38BDF8',
                fontSize: '0.875rem',
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Забыли пароль?
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
