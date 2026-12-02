import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  Plus,
  Search,
  Pencil,
  ShieldCheck,
  ArrowLeft,
  X,
  Mail,
  Phone,
  AlertCircle,
  Loader2,
  GraduationCap
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { ROLES, getRoleConfig } from '../constants/schoolConfig';
import { getInitials } from '../utils/formatters';
import {
  fetchUserDirectory,
  createUserViaEdgeFunction,
  updateUserProfileAndAssignments,
  toggleUserActiveStatus
} from '../services/userManagementService';
import { translateSupabaseError } from '../services/errorTranslator';

const EMPTY_FORM = {
  full_name: '',
  email: '',
  password: '',
  nip: '',
  phone: '',
  role: 'tim_kelas',
  unit: 'Wali Kelas',
  is_active: true,
  class_ids: [],
  student_ids: []
};

/**
 * Modul Manajemen Data Guru & Akun 7 Peran SD Binekas (Khusus `admin_it`).
 * Terhubung ke `public.profiles`, `class_teachers`, `student_parents`,
 * dan Edge Function `admin-create-user`.
 */
export default function TeacherManagementModule() {
  const { currentRole, classes, students, setActiveModule, addToast } = useSchool();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState('semua');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const loadDirectory = useCallback(async () => {
    if (!currentRole.canManageUsers) return;
    setLoading(true);
    try {
      const list = await fetchUserDirectory();
      setUsers(list);
    } catch (err) {
      addToast('error', 'Gagal Memuat Daftar Akun', translateSupabaseError(err));
    } finally {
      setLoading(false);
    }
  }, [currentRole.canManageUsers, addToast]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    if (!isModalOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen]);

  const kpi = useMemo(() => {
    const total = users.length;
    const activeCount = users.filter((u) => u.is_active).length;
    const teacherCount = users.filter((u) => u.role === 'tim_kelas').length;
    const inactiveCount = total - activeCount;
    return { total, activeCount, teacherCount, inactiveCount };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return users.filter((u) => {
      const matchQ =
        !q ||
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.nip || '').toLowerCase().includes(q) ||
        (u.unit || '').toLowerCase().includes(q);
      const matchRole = roleFilter === 'semua' || u.role === roleFilter;
      const matchStatus =
        statusFilter === 'semua'
          ? true
          : statusFilter === 'aktif'
          ? u.is_active
          : !u.is_active;
      return matchQ && matchRole && matchStatus;
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormData({
      ...EMPTY_FORM,
      class_ids: classes[0]?.id ? [classes[0].id] : []
    });
    setErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setFormData({
      full_name: u.full_name || '',
      email: u.email || '',
      password: '',
      nip: u.nip || '',
      phone: u.phone || '',
      role: u.role || 'tim_kelas',
      unit: u.unit || '',
      is_active: Boolean(u.is_active),
      class_ids: (u.classAssignments || []).map((ca) => ca.class_id),
      student_ids: (u.childLinks || []).map((cl) => cl.student_id)
    });
    setErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
    setErrors({});
  };

  const toggleSelection = (field, id) => {
    setFormData((prev) => {
      const current = prev[field] || [];
      const exists = current.includes(id);
      return {
        ...prev,
        [field]: exists ? current.filter((x) => x !== id) : [...current, id]
      };
    });
  };

  const validateForm = () => {
    const nextErr = {};
    if (!formData.full_name.trim()) nextErr.full_name = 'Nama lengkap wajib diisi.';
    if (!editingUser) {
      if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        nextErr.email = 'Format email sekolah tidak valid.';
      }
      if (!formData.password || formData.password.length < 8) {
        nextErr.password = 'Kata sandi awal minimal 8 karakter.';
      }
    }
    setErrors(nextErr);
    return Object.keys(nextErr).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm() || saving) return;

    setSaving(true);
    try {
      if (editingUser) {
        await updateUserProfileAndAssignments(
          editingUser.id,
          {
            full_name: formData.full_name.trim(),
            phone: formData.phone.trim() || null,
            nip: formData.nip.trim() || null,
            unit: formData.unit.trim() || null,
            role: formData.role,
            is_active: formData.is_active
          },
          {
            classIds: formData.class_ids,
            studentIds: formData.student_ids
          }
        );
        addToast('success', 'Profil Akun Diperbarui', `${formData.full_name} berhasil diperbarui.`);
      } else {
        await createUserViaEdgeFunction({
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
          full_name: formData.full_name.trim(),
          role: formData.role,
          nip: formData.nip.trim() || null,
          phone: formData.phone.trim() || null,
          unit: formData.unit.trim() || null,
          is_active: formData.is_active,
          class_ids: formData.role === 'tim_kelas' ? formData.class_ids : [],
          student_ids: formData.role === 'orang_tua' ? formData.student_ids : []
        });
        addToast(
          'success',
          'Akun Pengguna Baru Dibuat',
          `${formData.full_name} telah didaftarkan ke Supabase Auth & Profiles.`
        );
      }
      closeModal();
      await loadDirectory();
    } catch (err) {
      addToast('error', 'Gagal Menyimpan Akun', translateSupabaseError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u) => {
    try {
      const nextActive = !u.is_active;
      await toggleUserActiveStatus(u.id, nextActive);
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, is_active: nextActive } : x)));
      addToast(
        nextActive ? 'success' : 'warning',
        nextActive ? 'Akun Diaktifkan' : 'Akun Dinonaktifkan',
        `Status ${u.full_name} kini ${nextActive ? 'Aktif' : 'Nonaktif'}.`
      );
    } catch (err) {
      addToast('error', 'Gagal Mengubah Status Akun', translateSupabaseError(err));
    }
  };

  if (!currentRole?.canManageUsers) {
    return (
      <section className="max-w-xl mx-auto py-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#0099A8]/12 text-[#007E8B] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-extrabold text-[#1E293B]">
            Halaman Khusus Tim IT Sekolah
          </h1>
          <p className="text-sm text-slate-600">
            Manajemen akun dan penugasan peran hanya tersedia untuk peran Admin IT Sekolah Binekas.
          </p>
          <button
            type="button"
            onClick={() => setActiveModule('absensi_harian')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0099A8] text-white text-sm font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#0099A8]/12 text-[#007E8B] border border-[#0099A8]/25">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Panel Admin IT Sekolah Binekas</span>
          </span>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
            Manajemen Data Guru &amp; Pengguna (7 Peran)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Kelola profil pengguna, penugasan wali kelas, relasi orang tua siswa, serta pembuatan
            akun baru secara aman.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#006F7A] hover:bg-[#005B64] text-white font-bold text-xs sm:text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099A8]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Akun Baru</span>
          </button>
        </div>
      </section>

      {/* 4 Kartu KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Total Akun Terdaftar</p>
          <p className="font-display text-2xl font-extrabold text-[#1E293B] mt-1 tabular-nums">
            {kpi.total}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Akun Aktif</p>
          <p className="font-display text-2xl font-extrabold text-[#3F6B0B] mt-1 tabular-nums">
            {kpi.activeCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Tim Kelas / Wali Kelas</p>
          <p className="font-display text-2xl font-extrabold text-[#0369A1] mt-1 tabular-nums">
            {kpi.teacherCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500">Akun Nonaktif</p>
          <p className="font-display text-2xl font-extrabold text-[#B54708] mt-1 tabular-nums">
            {kpi.inactiveCount}
          </p>
        </div>
      </div>

      {/* Toolbar Filter */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6">
          <label htmlFor="user-search" className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Cari Nama / Email / NIP
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="user-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama pengguna, NIP, atau email..."
              className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="user-role-filter" className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Peran
          </label>
          <select
            id="user-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <option value="semua">Semua Peran (7)</option>
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="user-status-filter" className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Status Akun
          </label>
          <select
            id="user-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </div>
      </section>

      {/* Tabel Pengguna */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 flex flex-col items-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#0099A8]" aria-hidden="true" />
            <p className="text-sm font-semibold">Memuat daftar akun pengguna dari Supabase...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="font-bold text-sm text-slate-700">Tidak ada pengguna ditemukan</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3.5 px-4">Nama &amp; Unit</th>
                  <th className="py-3.5 px-4">Email &amp; Telepon</th>
                  <th className="py-3.5 px-4">Peran &amp; Penugasan</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const roleMeta = getRoleConfig(u.role);
                  return (
                    <tr key={u.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#0099A8]/12 text-[#006F7A] font-extrabold text-xs flex items-center justify-center shrink-0">
                            {getInitials(u.full_name)}
                          </div>
                          <div>
                            <p className="font-bold text-[#1E293B]">{u.full_name}</p>
                            <p className="text-xs text-slate-500">
                              {u.unit || '-'} {u.nip ? `• ${u.nip}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600 space-y-0.5">
                        <p className="inline-flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                          <span>{u.email}</span>
                        </p>
                        {u.phone && (
                          <p className="flex items-center gap-1.5 tabular-nums text-slate-500">
                            <Phone className="w-3.5 h-3.5 text-[#0099A8]" aria-hidden="true" />
                            <span>{u.phone}</span>
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${roleMeta.badgeClass}`}
                          >
                            {roleMeta.label}
                          </span>
                          {(u.classAssignments || []).map((ca) => (
                            <span
                              key={ca.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#29ABE2]/15 text-[#0369A1]"
                            >
                              <GraduationCap className="w-3 h-3" aria-hidden="true" />
                              {ca.classes?.name}
                            </span>
                          ))}
                          {(u.childLinks || []).map((cl) => (
                            <span
                              key={cl.id}
                              className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700"
                            >
                              Wali: {cl.students?.full_name}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            u.is_active
                              ? 'bg-[#76BC21]/15 text-[#3F6B0B] border-[#76BC21]/35'
                              : 'bg-[#E31E24]/12 text-[#B91C1C] border-[#E31E24]/30'
                          }`}
                        >
                          {u.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-[#0099A8] text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(u)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                              u.is_active
                                ? 'border-[#F37021]/35 bg-[#F37021]/10 text-[#B54708]'
                                : 'border-[#76BC21]/35 bg-[#76BC21]/15 text-[#3F6B0B]'
                            }`}
                          >
                            {u.is_active ? (
                              <>
                                <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Nonaktifkan</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Aktifkan</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Tambah / Edit Akun */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-modal-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-xl w-full max-h-[92dvh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
              <div>
                <h2 id="user-modal-title" className="font-display text-lg font-extrabold text-[#1E293B]">
                  {editingUser ? `Edit Akun: ${editingUser.full_name}` : 'Buat Akun Pengguna Baru'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingUser
                    ? 'Perbarui peran, unit, serta penugasan kelas/anak.'
                    : 'Membuat user di Supabase Auth + profil RBAC melalui Edge Function aman.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Tutup modal"
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label htmlFor="u-name" className="block text-xs font-bold text-[#1E293B] mb-1">
                  Nama Lengkap *
                </label>
                <input
                  id="u-name"
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData((p) => ({ ...p, full_name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                />
                {errors.full_name && (
                  <p className="text-xs text-[#B91C1C] font-semibold mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    {errors.full_name}
                  </p>
                )}
              </div>

              {!editingUser && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="u-email" className="block text-xs font-bold text-[#1E293B] mb-1">
                      Email Sekolah *
                    </label>
                    <input
                      id="u-email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                      placeholder="nama@binekas.sch.id"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                    />
                    {errors.email && (
                      <p className="text-xs text-[#B91C1C] font-semibold mt-1">{errors.email}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="u-pass" className="block text-xs font-bold text-[#1E293B] mb-1">
                      Kata Sandi Awal (min. 8 kar.) *
                    </label>
                    <input
                      id="u-pass"
                      type="password"
                      value={formData.password}
                      onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                    />
                    {errors.password && (
                      <p className="text-xs text-[#B91C1C] font-semibold mt-1">{errors.password}</p>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="u-role" className="block text-xs font-bold text-[#1E293B] mb-1">
                    Peran (RBAC)
                  </label>
                  <select
                    id="u-role"
                    value={formData.role}
                    onChange={(e) => setFormData((p) => ({ ...p, role: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-semibold"
                  >
                    {ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="u-unit" className="block text-xs font-bold text-[#1E293B] mb-1">
                    Unit / Jabatan
                  </label>
                  <input
                    id="u-unit"
                    type="text"
                    value={formData.unit}
                    onChange={(e) => setFormData((p) => ({ ...p, unit: e.target.value }))}
                    placeholder="Misal: Wali Kelas 5"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="u-nip" className="block text-xs font-bold text-[#1E293B] mb-1">
                    NIP / ID Pegawai (Opsional)
                  </label>
                  <input
                    id="u-nip"
                    type="text"
                    value={formData.nip}
                    onChange={(e) => setFormData((p) => ({ ...p, nip: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="u-phone" className="block text-xs font-bold text-[#1E293B] mb-1">
                    No. WhatsApp (Format 628...)
                  </label>
                  <input
                    id="u-phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="6281234567890"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Penugasan Kelas jika tim_kelas */}
              {formData.role === 'tim_kelas' && classes.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#1E293B]">Kelas yang Diampu:</p>
                  <div className="flex flex-wrap gap-2">
                    {classes.map((cls) => {
                      const checked = formData.class_ids.includes(cls.id);
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() => toggleSelection('class_ids', cls.id)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                            checked
                              ? 'bg-[#0099A8] text-white border-[#0099A8]'
                              : 'bg-[#F8FAFC] text-slate-700 border-slate-200'
                          }`}
                        >
                          {cls.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Penautan Siswa jika orang_tua */}
              {formData.role === 'orang_tua' && students.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#1E293B]">Tautkan Siswa (Anak):</p>
                  <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-xl p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-[#F8FAFC]">
                    {students.map((st) => {
                      const checked = formData.student_ids.includes(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => toggleSelection('student_ids', st.id)}
                          className={`text-left px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            checked
                              ? 'bg-[#0099A8]/15 border-[#0099A8] text-[#006F7A]'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          {st.full_name} ({st.classes?.name})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{editingUser ? 'Simpan Perubahan' : 'Buat Akun'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
