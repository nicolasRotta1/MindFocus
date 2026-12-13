import { useOutletContext } from 'react-router-dom';
import type { ProfileData } from '../Services/Auth';

export function useProfile() {
  return useOutletContext<{ usuario: ProfileData; setUsuario: (user: ProfileData) => void }>();
}
