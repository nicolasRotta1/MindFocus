import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, User, Trash2 } from 'lucide-react';
import { isAxiosError } from 'axios';
import { fetchCurrentUser, updateCurrentUser, deleteCurrentUser } from '../../Services/Auth';
import { errorMessage } from '../../config/api';
import { useProfile } from '../../routes/useProfile';
import './profile.css';
import Sidebar from '../../components/SideBar/sidebar';

export default function Profile() {
  const navigate = useNavigate();
  const { usuario, setUsuario } = useProfile();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [conflict, setConflict] = useState(false);
  const [formData, setFormData] = useState({ nome: '', email: '', telefone: '' });

  const reloadProfile = async () => {
    setIsSaving(true);
    try {
      const latest = await fetchCurrentUser();
      // Preserve o rascunho e atualize somente os campos não editados.
      setFormData(draft => ({
        nome: draft.nome === usuario.nome ? latest.nome : draft.nome,
        email: draft.email === (usuario.email ?? '') ? latest.email ?? '' : draft.email,
        telefone: draft.telefone === (usuario.telefone ?? '') ? latest.telefone ?? '' : draft.telefone,
      }));
      setUsuario(latest);
      setError('');
      setConflict(false);
      setSuccess('Dados recarregados. Confira suas alterações antes de salvar.');
    } catch (err) {
      setError(errorMessage(err, 'Erro ao recarregar o perfil.'));
    } finally {
      setIsSaving(false);
    }
  };

  const startEditing = () => {
    setConflict(false);
    setError('');
    setSuccess('');
    setFormData({ nome: usuario.nome, email: usuario.email ?? '', telefone: usuario.telefone ?? '' });
    setIsEditing(true);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (conflict || isSaving) return;
    setError('');
    setSuccess('');

    const email = formData.email.trim() || null;
    const telefone = formData.telefone.trim() || null;
    if (!email && !telefone) {
      setError('Informe um e-mail ou telefone.');
      return;
    }

    setIsSaving(true);
    try {
      setUsuario(await updateCurrentUser({ nome: formData.nome.trim(), email, telefone }, usuario.revision));
      setSuccess('Dados atualizados com sucesso!');
      setIsEditing(false);
    } catch (err) {
      setConflict(isAxiosError(err) && err.response?.status === 412);
      setError(errorMessage(err, 'Erro ao atualizar dados. Tente novamente.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Tem certeza que deseja deletar sua conta? Esta ação não pode ser desfeita.')) {
      return;
    }

    if (!confirm('Seu perfil, hábitos e registros serão apagados. As notificações permanecerão armazenadas. Continuar?')) {
      return;
    }

    setSuccess('');
    setError('');
    setIsDeleting(true);
    try {
      await deleteCurrentUser();
    } catch (err) {
      setError(errorMessage(err, 'Erro ao deletar conta. Tente novamente.'));
      setIsDeleting(false);
    }
  };

  return (
    <div className="mf-app-root">
      <Sidebar />
      <div className="mf-main-content">
        <main className="mf-main-padded">
          <div className="profile-header">
            <button className="profile-back" onClick={() => navigate('/dashboard')}>
              <ArrowLeft size={20} />
              <span>Voltar</span>
            </button>
            <h1>Meu Perfil</h1>
          </div>

          <div className="profile-card">
            {error && <div role="alert" className="profile-error">{error}</div>}
            {success && <div role="status" className="profile-success">{success}</div>}

            {!isEditing ? (
              // Visualização
              <div className="profile-view">
                <div className="profile-info-group">
                  <div className="profile-info-item">
                    <label>Nome</label>
                    <div className="profile-value">
                      <User size={18} />
                      <span>{usuario.nome}</span>
                    </div>
                  </div>

                  {usuario.email && (
                    <div className="profile-info-item">
                      <label>Email</label>
                      <div className="profile-value">
                        <Mail size={18} />
                        <span>{usuario.email}</span>
                      </div>
                    </div>
                  )}

                  {usuario.telefone && (
                    <div className="profile-info-item">
                      <label>Telefone</label>
                      <div className="profile-value">
                        <Phone size={18} />
                        <span>{usuario.telefone}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="profile-actions">
                  <button
                    className="profile-btn profile-btn-primary"
                    onClick={startEditing} disabled={isDeleting}
                  >
                    Editar Perfil
                  </button>
                  <button
                    className="profile-btn profile-btn-danger"
                    onClick={handleDelete}
                    disabled={isDeleting}
                  >
                    <Trash2 size={18} />
                    {isDeleting ? 'Deletando...' : 'Deletar Conta'}
                  </button>
                </div>
              </div>
            ) : (
              // Edição
              <form className="profile-form" onSubmit={handleSave}>
                <div className="profile-form-group">
                  <label htmlFor="nome">Nome</label>
                  <input
                    id="nome"
                    type="text"
                    name="nome"
                    minLength={3}
                    maxLength={80}
                    value={formData.nome}
                    onChange={handleChange}
                    className="profile-input"
                    required
                  />
                </div>

                <div className="profile-form-group">
                  <label htmlFor="email">Email</label>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="profile-input"
                  />
                </div>

                <div className="profile-form-group">
                  <label htmlFor="telefone">Telefone</label>
                  <input
                    id="telefone"
                    type="tel"
                    name="telefone"
                    value={formData.telefone}
                    onChange={handleChange}
                    className="profile-input"
                  />
                </div>

                <small>Informe pelo menos um contato. Use de 10 a 15 dígitos no telefone, com + opcional.</small>

                {conflict && (
                  <button type="button" className="profile-btn profile-btn-outline"
                    onClick={reloadProfile} disabled={isSaving}>Recarregar perfil</button>
                )}
                <div className="profile-form-actions">
                  <button
                    type="button"
                    className="profile-btn profile-btn-outline"
                    onClick={() => {
                      setIsEditing(false);
                      setError('');
                      setSuccess('');
                    }}
                    disabled={isSaving}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="profile-btn profile-btn-primary"
                    disabled={isSaving || conflict}
                  >
                    {isSaving ? 'Salvando...' : 'Salvar Alterações'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
