'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { ApiError, getSession, loginRequest, setToken } from '../../lib/api';

/**
 * HU-03: formulario de login. Consume GET /auth/login con el header
 * X-Jwt-Secret, guarda el accessToken en localStorage y redirige al catálogo.
 * Los errores 401 se muestran diferenciados (usuario vs contraseña).
 */
export default function LoginPage(): React.JSX.Element {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // ¿Ya hay sesión? → directo al catálogo
    if (getSession()) router.replace('/products');
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError('Introduce usuario y contraseña');
      return;
    }

    try {
      setSubmitting(true);
      const { accessToken } = await loginRequest(username.trim(), password);
      setToken(accessToken);
      router.push('/products');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          // 401 diferenciado: «Usuario no existe» vs «Contraseña incorrecta»
          setError(err.message);
        } else if (err.status === 400) {
          setError('Introduce usuario y contraseña');
        } else {
          setError(err.message);
        }
      } else {
        setError('Error inesperado al iniciar sesión');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="form-card login-card" onSubmit={handleSubmit} noValidate>
        <h1>Iniciar sesión</h1>
        <p className="login-sub">
          Catálogo de Productos UPC — usa tu cuenta demo (ver README).
        </p>

        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}

        <div className="form-field">
          <label htmlFor="username">Usuario</label>
          <input
            id="username"
            name="username"
            type="email"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            aria-invalid={Boolean(error)}
          />
        </div>

        <div className="form-field">
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(error)}
          />
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn--primary"
            disabled={submitting}
          >
            {submitting ? 'Entrando…' : 'Entrar'}
          </button>
        </div>
      </form>
    </div>
  );
}
