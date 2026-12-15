import api, { API_ENDPOINTS } from '../config/api';
import { clearToken, getToken, setToken } from './session';

export interface ProfileData {
  revision: string;
  nome: string;
  email?: string;
  telefone?: string;
}

interface ProfileUpdate {
  nome: string;
  email: string | null;
  telefone: string | null;
}

interface LoginRequest {
  identificador: string;
  senha: string;
}

interface RegisterRequest {
  nome: string;
  email?: string;
  telefone?: string;
  senha: string;
}

export async function login(identificador: string, senha: string) {
  const body: LoginRequest = { identificador, senha };
  const { data } = await api.post<{ token: string }>(API_ENDPOINTS.AUTH.LOGIN, body);
  if (!data?.token) throw new Error('Resposta inesperada do servidor');
  setToken(data.token);
}

export async function register(payload: RegisterRequest) {
  await api.post<string>(API_ENDPOINTS.AUTH.REGISTER, payload);
}

export async function logout() {
  const token = getToken();
  try {
    await api.post(API_ENDPOINTS.AUTH.LOGOUT, null, { timeout: 5000 });
  } catch {
    // A saída local também funciona quando a API está indisponível.
  } finally {
    clearToken(token);
  }
}

function profile(data: Omit<ProfileData, 'revision'>, revision: unknown): ProfileData {
  if (!data?.nome || typeof revision !== 'string') throw new Error('Resposta de perfil inválida.');
  return { ...data, revision };
}

export async function fetchCurrentUser(signal?: AbortSignal) {
  const { data, headers } = await api.get<Omit<ProfileData, 'revision'>>(API_ENDPOINTS.USUARIO.ATUAL,
    { signal, timeout: 15000 });
  return profile(data, headers.etag);
}

export async function updateCurrentUser(payload: ProfileUpdate, revision: string) {
  const { data, headers } = await api.put<Omit<ProfileData, 'revision'>>(API_ENDPOINTS.USUARIO.ATUAL,
    payload, { headers: { 'If-Match': revision } });
  return profile(data, headers.etag);
}

export async function deleteCurrentUser() {
  const token = getToken();
  await api.delete(API_ENDPOINTS.USUARIO.ATUAL);
  clearToken(token);
}
