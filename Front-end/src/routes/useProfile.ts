import { useOutletContext } from 'react-router-dom';
import type { ProfileData } from '../services/auth';

export function useProfile() {
  return useOutletContext<{ usuario: ProfileData; setUsuario: (user: ProfileData) => void }>();
}
