import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getBaseUrl } from '../api';
import Toast from './Toast';

export default function ForgotPassword() {
  const [step, setStep] = useState<'login' | 'details'>('login'); // Шаг 1: логин, Шаг 2: детали
  const [username, setUsername] = useState('');
  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Шаг 1: Если вводится логин
    if (step === 'login') {
      if (!username.trim()) {
        setError('Введите логин');
        return;
      }

      setLoading(true);

      try {
        const response = await fetch(`${getBaseUrl()}/api/v1/password-reset-public`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: username.trim(),
            message: message.trim() || null,
          }),
        });

        if (!response.ok) {
          let errorMessage = 'Не удалось отправить заявку';
          console.log('Response status:', response.status);
          try {
            const data = await response.json();
            console.log('Response data:', data);
            errorMessage = data.detail || errorMessage;
          } catch (parseError) {
            console.log('Failed to parse JSON:', parseError);
            // Если не удалось распарсить JSON
            if (response.status === 404) {
              errorMessage = 'Пользователь не найден';
            } else if (response.status === 400) {
              errorMessage = 'Некорректные данные';
            }
          }
          console.log('Final error message:', errorMessage);
          setError(errorMessage);
          setLoading(false);
          return;
        }

        setShowToast(true);
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      } catch (err) {
        // Это сетевая ошибка (сервер недоступен)
        setError('Ошибка соединения с сервером');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Шаг 2: Если вводятся ФИО + дата рождения
    if (step === 'details') {
      if (!lastName.trim() || !firstName.trim()) {
        setError('Укажите фамилию и имя');
        return;
      }

      if (!birthDate) {
        setError('Укажите дату рождения');
        return;
      }

      setLoading(true);

      try {
        const response = await fetch(`${getBaseUrl()}/api/v1/password-reset-public`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            last_name: lastName.trim(),
            first_name: firstName.trim(),
            middle_name: middleName.trim() || null,
            birth_date: birthDate || null,
            message: message.trim() || null,
          }),
        });

        if (!response.ok) {
          let errorMessage = 'Не удалось отправить заявку';
          console.log('Response status:', response.status);
          try {
            const data = await response.json();
            console.log('Response data:', data);
            errorMessage = data.detail || errorMessage;
          } catch (parseError) {
            console.log('Failed to parse JSON:', parseError);
            // Если не удалось распарсить JSON
            if (response.status === 404) {
              errorMessage = 'Пользователь не найден';
            } else if (response.status === 400) {
              errorMessage = 'Некорректные данные';
            }
          }
          console.log('Final error message:', errorMessage);
          setError(errorMessage);
          setLoading(false);
          return;
        }

        setShowToast(true);
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      } catch (err) {
        // Это сетевая ошибка (сервер недоступен)
        setError('Ошибка соединения с сервером');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#0F172A',
    }}>
      <div style={{
        background: '#1E293B',
        padding: '2rem',
        borderRadius: '8px',
        border: '1px solid #334155',
        width: '100%',
        maxWidth: '500px',
      }}>
        <h1 style={{
          color: '#F8FAFC',
          fontSize: '1.5rem',
          marginBottom: '0.5rem',
          textAlign: 'center',
        }}>
          Восстановление пароля
        </h1>
        <p style={{
          color: '#94A3B8',
          fontSize: '0.875rem',
          textAlign: 'center',
          marginBottom: '1.5rem',
        }}>
          Укажите ваш логин или ФИО. Администратор рассмотрит заявку и сбросит пароль.
        </p>

        <form onSubmit={handleSubmit}>
          {step === 'login' ? (
            <>
              {/* ШАГ 1: Ввод логина */}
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
                  disabled={loading}
                  placeholder="Введите ваш логин"
                  autoFocus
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

              <div style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
                <button
                  type="button"
                  onClick={() => setStep('details')}
                  disabled={loading}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#38BDF8',
                    fontSize: '0.875rem',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Не помню логин
                </button>
              </div>
            </>
          ) : (
            <>
              {/* ШАГ 2: Ввод ФИО + дата рождения */}
              <div style={{ marginBottom: '1rem' }}>
                <label style={{
                  display: 'block',
                  color: '#CBD5E1',
                  marginBottom: '0.5rem',
                  fontSize: '0.875rem',
                }}>
                  Фамилия <span style={{ color: '#F87171' }}>*</span>
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  disabled={loading}
                  placeholder="Ваша фамилия"
                  required
                  autoFocus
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

              <div style={{ marginBottom: '1rem' }}>
                <label style={{
                  display: 'block',
                  color: '#CBD5E1',
                  marginBottom: '0.5rem',
                  fontSize: '0.875rem',
                }}>
                  Имя <span style={{ color: '#F87171' }}>*</span>
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  disabled={loading}
                  placeholder="Ваше имя"
                  required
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

              <div style={{ marginBottom: '1rem' }}>
                <label style={{
                  display: 'block',
                  color: '#CBD5E1',
                  marginBottom: '0.5rem',
                  fontSize: '0.875rem',
                }}>
                  Отчество (необязательно)
                </label>
                <input
                  type="text"
                  value={middleName}
                  onChange={(e) => setMiddleName(e.target.value)}
                  disabled={loading}
                  placeholder="Ваше отчество"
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
                  Дата рождения <span style={{ color: '#F87171' }}>*</span>
                </label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  disabled={loading}
                  required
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

              <div style={{ marginBottom: '1rem', textAlign: 'center' }}>
                <button
                  type="button"
                  onClick={() => setStep('login')}
                  disabled={loading}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#38BDF8',
                    fontSize: '0.875rem',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  ← Вернуться к вводу логина
                </button>
              </div>
            </>
          )}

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
              marginBottom: '1rem',
            }}
          >
            {loading ? 'Отправляем...' : 'Отправить заявку'}
          </button>

          <button
            type="button"
            onClick={() => navigate('/login')}
            disabled={loading}
            style={{
              width: '100%',
              padding: '0.75rem',
              background: 'transparent',
              color: '#94A3B8',
              border: '1px solid #334155',
              borderRadius: '4px',
              fontSize: '0.875rem',
              cursor: 'pointer',
            }}
          >
            ← Вернуться к входу
          </button>
        </form>
      </div>

      {showToast && (
        <Toast
          message="Заявка отправлена! Администратор рассмотрит её в ближайшее время."
          onClose={() => setShowToast(false)}
        />
      )}
    </div>
  );
}
