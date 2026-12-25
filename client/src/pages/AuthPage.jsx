import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Field from '../components/Field';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    // Clear a field's error as soon as the user starts fixing it.
    setErrors((errs) => (errs[name] ? { ...errs, [name]: undefined } : errs));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (isRegister && !values.name.trim()) errs.name = 'Name is required';
    if (!/^\S+@\S+\.\S+$/.test(values.email)) errs.email = 'Enter a valid email';
    if (isRegister ? values.password.length < 8 : !values.password) {
      errs.password = isRegister ? 'Use at least 8 characters' : 'Password is required';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setFormError('');
    try {
      if (isRegister) await register(values);
      else await login({ email: values.email, password: values.password });
      navigate('/', { replace: true });
    } catch (err) {
      setErrors(err.fieldErrors?.() ?? {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-brand">
        <span className="logo">Trackr</span>
        <p>Keep every job application, interview and follow-up in one place, and see where your search stands.</p>
      </div>
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        {isRegister && (
          <Field label="Name" name="name" value={values.name} onChange={set} error={errors.name} autoComplete="name" autoFocus />
        )}
        <Field label="Email" name="email" type="email" value={values.email} onChange={set} error={errors.email} autoComplete="email" autoFocus={!isRegister} />
        <Field
          label="Password"
          name="password"
          type="password"
          value={values.password}
          onChange={set}
          error={errors.password}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
        />
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
        </button>
        <p className="auth-switch">
          {isRegister ? 'Already have an account? ' : 'New here? '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link>
        </p>
      </form>
    </main>
  );
}
