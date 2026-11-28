import { useState, type FormEvent } from 'react';
import { Icon } from '../components/Icons';

export function Login({ onLogin, busy, error }: {
  onLogin: (username: string, password: string) => Promise<void>;
  busy: boolean;
  error: string | null;
}) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!busy && username.trim() && password) void onLogin(username.trim(), password);
  }
  return <main className="auth-screen">
    <div className="auth-visual" aria-hidden="true">
      <div className="auth-logo">P<span>B</span></div>
      <span className="auth-eyebrow">PERUBUDGET DISTRIBUTED</span>
      <h1>Inteligencia distribuida para analizar el presupuesto público.</h1>
      <p>Entrenamiento K-Means en Go, datos abiertos del MEF y un tablero de impacto social.</p>
      <div className="auth-visual-stats"><span>3,642,510 registros</span><span>2 nodos TCP</span><span>Modelo municipal</span></div>
    </div>
    <div className="auth-form-area">
      <section className="auth-card">
        <div className="auth-card-icon"><Icon name="database" size={23}/></div>
        <span className="section-tag">ACCESO DE DEMOSTRACIÓN · TB2</span>
        <h2>Iniciar sesión</h2>
        <p>Ingresa las credenciales generadas localmente para acceder al tablero y administrar entrenamientos.</p>
        <form onSubmit={submit} className="form-stack">
          <label className="field"><span>Usuario</span><input autoComplete="username" value={username} maxLength={64} onChange={e => setUsername(e.target.value)} required/></label>
          <label className="field"><span>Contraseña</span><input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required/></label>
          {error && <div role="alert" className="notice notice-error"><Icon name="alert" size={18}/>{error}</div>}
          <button type="submit" disabled={busy} className="button button-primary button-wide">{busy ? 'Verificando acceso…' : 'Acceder a PeruBudget'} <Icon name="arrow" size={16}/></button>
        </form>
        <p className="auth-note">Contraseña disponible en la consola después de ejecutar <code>scripts/tb2/configurar_acceso.ps1</code>. Sesión local con cookie HttpOnly.</p>
      </section>
    </div>
  </main>;
}
