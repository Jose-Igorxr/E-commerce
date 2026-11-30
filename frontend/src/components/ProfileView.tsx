import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  User as UserIcon,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  UserCheck,
  Upload,
  Link2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Lock,
  Save,
  Camera,
} from 'lucide-react'
import {
  fetchCurrentUser,
  lookupCepAddress,
  updateUserProfile,
} from '../services/api'
import type { UserProfile } from '../types/store'

interface ProfileViewProps {
  user: UserProfile
  onBack: () => void
  onProfileUpdated: (updatedUser: UserProfile) => void
}

export default function ProfileView({
  user,
  onBack,
  onProfileUpdated,
}: ProfileViewProps) {
  const [loadingProfile, setLoadingProfile] = useState<boolean>(true)
  const [saving, setSaving] = useState<boolean>(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Campos do formulário de perfil
  const [username, setUsername] = useState<string>(user.username)
  const [email, setEmail] = useState<string>(user.email)
  const [firstName, setFirstName] = useState<string>(user.first_name || '')
  const [lastName, setLastName] = useState<string>(user.last_name || '')
  const [phone, setPhone] = useState<string>(user.phone || '')
  const [bio, setBio] = useState<string>(user.bio || '')
  const [cep, setCep] = useState<string>(user.cep || '')
  const [address, setAddress] = useState<string>(user.address || '')
  const [newPassword, setNewPassword] = useState<string>('')

  // Foto de perfil (Upload local em media/avatars/ ou URL externa)
  const [avatarMode, setAvatarMode] = useState<'upload' | 'url'>('upload')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarUrl, setAvatarUrl] = useState<string>(user.avatar_url || '')
  const [avatarPreview, setAvatarPreview] = useState<string>(user.avatar || '')
  const [clearAvatar, setClearAvatar] = useState<boolean>(false)
  const [lookingUpCep, setLookingUpCep] = useState<boolean>(false)

  // GET /api/auth/me/ ao abrir a seção de perfil para buscar os dados mais recentes
  useEffect(() => {
    setLoadingProfile(true)
    fetchCurrentUser()
      .then((fresh) => {
        setUsername(fresh.username)
        setEmail(fresh.email)
        setFirstName(fresh.first_name || '')
        setLastName(fresh.last_name || '')
        setPhone(fresh.phone || '')
        setBio(fresh.bio || '')
        setCep(fresh.cep || '')
        setAddress(fresh.address || '')
        setAvatarUrl(fresh.avatar_url || '')
        setAvatarPreview(fresh.avatar || '')
        onProfileUpdated(fresh)
      })
      .catch(() => {})
      .finally(() => setLoadingProfile(false))
  }, [])

  const handleCepLookup = async (rawCep: string) => {
    const clean = rawCep.replace(/\D/g, '')
    setCep(rawCep)
    if (clean.length === 8) {
      setLookingUpCep(true)
      try {
        const found = await lookupCepAddress(clean)
        const formattedAddr = [
          found.street,
          found.neighborhood,
          `${found.city} - ${found.state}`,
        ]
          .filter(Boolean)
          .join(', ')
        if (formattedAddr) {
          setAddress(formattedAddr)
        }
      } catch {
        // Ignora silenciosamente se o CEP não for encontrado
      } finally {
        setLookingUpCep(false)
      }
    }
  }

  // PUT /api/auth/me/ para atualizar as informações e foto de perfil do usuário
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)
    setSaving(true)

    try {
      const updated = await updateUserProfile({
        username: username.trim(),
        email: email.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        cep: cep.trim(),
        address: address.trim(),
        avatar_url: avatarMode === 'url' ? avatarUrl.trim() : '',
        avatar_file: avatarMode === 'upload' ? avatarFile : null,
        clear_avatar: clearAvatar || (avatarMode === 'url' && !avatarUrl.trim()),
        new_password: newPassword.trim() || undefined,
      })

      onProfileUpdated(updated)
      setAvatarFile(null)
      setClearAvatar(false)
      setAvatarPreview(updated.avatar || '')
      setNewPassword('')
      setSuccessMsg('Suas informações de perfil foram atualizadas com sucesso!')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } }
      setErrorMsg(
        axiosErr.response?.data?.detail ||
          'Não foi possível salvar as alterações do perfil. Verifique os dados informados.',
      )
    } finally {
      setSaving(false)
    }
  }

  const displayName =
    `${firstName} ${lastName}`.trim() || user.first_name || user.username

  return (
    <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-6">
      {/* Topo da Página de Perfil */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-500 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para a Loja
          </button>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Meu Perfil
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Visualize e atualize seus dados pessoais, foto de perfil e endereço padrão
          </p>
        </div>

        <div>
          {user.is_seller ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              Conta Vendedor / Administrador
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              Conta Cliente Verificado
            </span>
          )}
        </div>
      </div>

      {/* Card Principal do Perfil */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        {/* Banner Superior + Foto de Perfil */}
        <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 px-6 py-8 text-white">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full bg-white/20 border-4 border-white shadow-lg overflow-hidden flex items-center justify-center shrink-0">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt={displayName}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      ;(e.currentTarget as HTMLImageElement).style.display = 'none'
                    }}
                  />
                ) : (
                  <UserIcon className="w-11 h-11 text-white" />
                )}
              </div>

              <label
                title="Alterar foto de perfil"
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-slate-900 text-white border-2 border-white flex items-center justify-center shadow-md hover:bg-indigo-600 transition cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null
                    if (file) {
                      setAvatarMode('upload')
                      setAvatarFile(file)
                      setClearAvatar(false)
                      setAvatarPreview(URL.createObjectURL(file))
                    }
                  }}
                />
              </label>
            </div>

            <div className="text-center sm:text-left space-y-1 flex-1 min-w-0">
              <h2 className="text-xl font-extrabold truncate">{displayName}</h2>
              <p className="text-xs text-indigo-100">
                @{user.username} • {user.email}
              </p>
              {bio && (
                <p className="text-xs text-white/90 max-w-xl line-clamp-2 pt-1">
                  {bio}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {loadingProfile && (
            <div className="text-xs text-slate-400">
              Sincronizando dados do perfil com o servidor...
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Seção 1: Imagem de Perfil */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Foto de Perfil
                </h3>
                <p className="text-xs text-slate-500">
                  Esta imagem aparece ao lado do seu nome na barra de navegação superior
                </p>
              </div>

              <div className="inline-flex rounded-xl bg-white p-0.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setAvatarMode('upload')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    avatarMode === 'upload'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Enviar Arquivo
                </button>
                <button
                  type="button"
                  onClick={() => setAvatarMode('url')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    avatarMode === 'url'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  URL Externa
                </button>
              </div>
            </div>

            {avatarMode === 'upload' ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer">
                  <Upload className="w-4 h-4 text-indigo-600" />
                  <span>
                    {avatarFile
                      ? `Selecionado: ${avatarFile.name}`
                      : 'Escolher foto do computador (PNG, JPG, WebP)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null
                      if (file) {
                        setAvatarFile(file)
                        setClearAvatar(false)
                        setAvatarPreview(URL.createObjectURL(file))
                      }
                    }}
                  />
                </label>

                {avatarPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarFile(null)
                      setAvatarUrl('')
                      setAvatarPreview('')
                      setClearAvatar(true)
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remover foto atual
                  </button>
                )}
              </div>
            ) : (
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => {
                  setAvatarUrl(e.target.value)
                  setAvatarPreview(e.target.value)
                  setClearAvatar(false)
                }}
                placeholder="https://images.unsplash.com/..."
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            )}
          </div>

          {/* Seção 2: Dados Pessoais e de Acesso */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Informações Pessoais & Conta
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Seu primeiro nome"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sobrenome
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Seu sobrenome"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome de Usuário (Login)
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Telefone / WhatsApp
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alterar Senha (Opcional)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Deixe em branco para manter a atual"
                    className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sobre / Bio
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={
                  user.is_seller
                    ? 'Apresentação da sua loja ou perfil de vendedor...'
                    : 'Um pouco sobre você ou suas preferências...'
                }
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Seção 3: Endereço Padrão */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Endereço Padrão de Entrega
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  CEP {lookingUpCep && <span className="text-indigo-600">(Buscando...)</span>}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={9}
                    value={cep}
                    onChange={(e) => handleCepLookup(e.target.value)}
                    placeholder="01001-000"
                    className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Endereço Completo
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, Número, Bairro, Cidade - UF"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Rodapé de Ações */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50 shadow-xs transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando Alterações...' : 'Salvar Alterações'}
            </button>
          </div>
        </div>
      </form>
    </main>
  )
}
