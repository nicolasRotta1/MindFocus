import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { login, register } from '../../services/auth';
import { errorMessage } from '../../config/api';
import { Brand } from '../../components/Navigation/Navigation';
import './access.css';

function Password({ confirm, signup, busy }: { confirm?: boolean; signup: boolean; busy: boolean }) {
  const [visible, setVisible] = useState(false);
  const id = confirm ? 'confirmPassword' : 'password';
  return (
    <div>
      <label htmlFor={id}>{confirm ? 'Confirmar senha' : 'Senha'}</label>
      <div className="secret">
        <input disabled={busy} id={id} name={id} type={visible ? 'text' : 'password'} required
          autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined}
          placeholder={signup && !confirm ? 'Pelo menos 8 caracteres' : undefined} />
        <button className="icon" type="button" onClick={() => setVisible(!visible)}
          aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + (confirm ? 'confirmação' : 'senha')}>
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}

export default function Access({ signup = false }: { signup?: boolean }) {
  const navigate = useNavigate();
  const [phone, setPhone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const identifier = String(data.get('identifier')).trim();
    const senha = String(data.get('password'));
    if (signup && senha !== data.get('confirmPassword')) {
      setError('As senhas não coincidem.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      if (signup) {
        await register({ nome: String(data.get('fullName')).trim(), senha,
          ...(phone ? { telefone: identifier } : { email: identifier }) });
        navigate('/login');
      } else {
        await login(identifier, senha);
      }
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível continuar. Tente novamente.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="access">
      <div className="access-body">
        <Brand />
        <form onSubmit={submit} className="fields">
          <h1>{signup ? 'Criar conta' : 'Entrar'}</h1>
          {signup && <>
            <label>Nome completo
              <input disabled={busy} name="fullName" id="fullName" minLength={3} maxLength={80} autoComplete="name" required />
            </label>
            <fieldset disabled={busy}>
              <legend>Como prefere entrar?</legend>
              <div className="segment">
                <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>E-mail</button>
                <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>Telefone</button>
              </div>
            </fieldset>
          </>}
          <label>{!signup ? 'E-mail ou telefone' : phone ? 'Telefone' : 'E-mail'}
            <input disabled={busy} key={String(phone)} id="identifier" name="identifier" required
              type={!signup ? 'text' : phone ? 'tel' : 'email'}
              placeholder={phone ? 'DDD e número, sem espaços' : undefined}
              autoComplete={!signup ? 'username' : phone ? 'tel' : 'email'} />
          </label>
          <Password busy={busy} signup={signup} />
          {signup && <Password busy={busy} signup confirm />}
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? 'Aguarde…' : signup ? 'Criar conta' : 'Entrar'} <ArrowRight />
          </button>
          <p>{signup ? 'Já tem conta? ' : 'Ainda não tem conta? '}
            <Link to={signup ? '/login' : '/cadastro'}>{signup ? 'Entrar' : 'Criar conta'}</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
