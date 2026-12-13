import api, { API_ENDPOINTS } from '../config/api';
import { clearToken, getToken, setToken } from './session';

export interface ProfileData {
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

export async function fetchCurrentUser(signal: AbortSignal) {
  const { data } = await api.get<ProfileData>(API_ENDPOINTS.USUARIO.ATUAL, { signal, timeout: 15000 });
  if (!data?.nome) throw new Error('Resposta de perfil inválida.');
  return data;
}

export async function updateCurrentUser(payload: ProfileUpdate) {
  const { data } = await api.put<ProfileData>(API_ENDPOINTS.USUARIO.ATUAL, payload);
  if (!data?.nome) throw new Error('Resposta de perfil inválida.');
  return data;
}

export async function deleteCurrentUser() {
  const token = getToken();
  await api.delete(API_ENDPOINTS.USUARIO.ATUAL);
  clearToken(token);
}
