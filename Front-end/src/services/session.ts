import { useSyncExternalStore } from 'react';

const key = 'authToken';
const changeEvent = 'mindfocus:session';

export function getToken() {
  return localStorage.getItem(key);
}

export function setToken(token: string) {
  localStorage.setItem(key, token);
  window.dispatchEvent(new Event(changeEvent));
}

export function clearToken(expected: string | null) {
  if (!expected || expected !== getToken()) return;
  localStorage.removeItem(key);
  window.dispatchEvent(new Event(changeEvent));
}

function subscribe(listener: () => void) {
  window.addEventListener(changeEvent, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(changeEvent, listener);
    window.removeEventListener('storage', listener);
  };
}

export function useToken() {
  return useSyncExternalStore(subscribe, getToken);
}
