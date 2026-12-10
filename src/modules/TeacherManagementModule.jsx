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
  GraduationCap,
  Trash2
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { LOGIN_ROLE_IDS, LOGIN_ROLE_OPTIONS, getRoleConfig } from '../constants/schoolConfig';
import { getInitials } from '../utils/formatters';
import {
  fetchUserDirectory,
  createUserViaEdgeFunction,
  updateUserProfileAndAssignments,
  toggleUserActiveStatus,
  deleteUserAccount
} from '../services/userManagementService';
import { translateSupabaseError } from '../services/errorTranslator';

const OFFICIAL_CLASS_TEACHERS = {
  '1 Gumujeng': { homeroom: 'Bu Nunik', phone: '08997121538', team: 'Bu Bilqis (085864585343), Bu Isma (085871270275)' },
  '1 Someah': { homeroom: 'Bu Ghina', phone: '081221550062', team: 'Bu Aul (089528916281), Bu Aci (082115221780)' },
  '2 Rancage': { homeroom: 'Bu Bella', phone: '082119173799', team: 'Bu Ria (085724606056), Pa Fadly (085934806481)' },
  '2 Gentur': { homeroom: 'Bu Alif', phone: '082126160701', team: 'Bu Muthia (08953899573020)' },
  '3 Calakan': { homeroom: 'Bu Any', phone: '08121462165', team: 'Pa Fachmi (08980413446), Bu Aya (081288516494)' },
  '3 Singer': { homeroom: 'Bu Anggi', phone: '082182180061', team: 'Bu Tia (081222500121)' },
  '4 Jatmika': { homeroom: 'Pa Fauzan', phone: '081324104897', team: 'Bu Hana (085724420575), Bu Wida' },
  '4 Gumanti': { homeroom: 'Bu Nurul', phone: '085659835437', team: 'Bu Sun (082321105188)' },
  '4 Marahmay': { homeroom: 'Bu Ami', phone: '087800076770', team: 'Bu Devita (0881023396112)' },
  '5 Rucita': { homeroom: 'Bu Gita', phone: '0895365821016', team: 'Bu Putri (08992151064)' },
  '5 Binangkit': { homeroom: 'Bu Tami', phone: '082219019600', team: 'Bu Rim Rim (081290809321)' },
  '5 Macakal': { homeroom: 'Pa Laksono', phone: '082320851858', team: 'Bu Annita (085722901471)' },
  '6 Gumilang': { homeroom: 'Bu Ranita', phone: '08979494010', team: 'Bu Alia (081395067972)' },
  '6 Sonagar': { homeroom: 'Bu Vinna', phone: '089504151344', team: 'Bu Dea (082215251012)' },
  '6 Parigel': { homeroom: 'Pak Farhan', phone: '089652079491', team: 'Bu Annisa (087825938101)' }
};

const DEFAULT_UNIT_BY_ROLE = {
  orang_tua: 'Orang Tua Siswa',
  tim_kelas: 'Wali Kelas',
  uks: 'Unit Kesehatan Sekolah (UKS)',
  admin_it: 'IT & Pengelola Akun Sistem',
  manajemen: 'Kepala Sekolah & Manajemen',
  admin_tu: 'Tata Usaha & Operator',
  keuangan: 'Bagian Keuangan'
};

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
 * Modul Manajemen Data Guru & Akun 5 Peran SD Binekas (Khusus `admin_it`).
 * Terhubung ke `public.profiles`, `class_teachers`, `student_parents`,
 * dan Edge Function `admin-create-user`.
 */
export default function TeacherManagementModule() {
  const {
    profile,
    currentRole,
    classes,
    students,
    setActiveModule,
    addToast,
    refreshMasterData
  } = useSchool();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState('semua');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [studentLinkSearch, setStudentLinkSearch] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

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
    if (!isModalOpen && !deleteTarget) return undefined;
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget && !deleting) {
        setDeleteTarget(null);
      } else if (isModalOpen && !saving) {
        closeModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, saving, deleteTarget, deleting]);

  const visibleUsers = useMemo(
    () => users.filter((u) => LOGIN_ROLE_IDS.includes(u.role)),
    [users]
  );

  const kpi = useMemo(() => {
    const total = visibleUsers.length;
    const activeCount = visibleUsers.filter((u) => u.is_active).length;
    const teacherCount = visibleUsers.filter((u) => u.role === 'tim_kelas').length;
    const inactiveCount = total - activeCount;
    return { total, activeCount, teacherCount, inactiveCount };
  }, [visibleUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return visibleUsers.filter((u) => {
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
  }, [visibleUsers, searchQuery, roleFilter, statusFilter]);

  const openCreateTeacherForClass = (cls, meta) => {
    setEditingUser(null);
    setFormData({
      ...EMPTY_FORM,
      full_name: meta?.homeroom || '',
      phone: meta?.phone || '',
      role: 'tim_kelas',
      unit: `Wali Kelas ${cls.name}`,
      class_ids: [cls.id]
    });
    setErrors({});
    setIsModalOpen(true);
  };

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
        nextErr.email = 'Format email tidak valid.';
      }
      if (!formData.password || formData.password.length < 8) {
        nextErr.password = 'Kata sandi awal minimal 8 karakter.';
      }
    } else if (formData.password && formData.password.length < 8) {
      nextErr.password = 'Kata sandi baru minimal 8 karakter.';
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
        const updateResult = await updateUserProfileAndAssignments(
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
            studentIds: formData.student_ids,
            newPassword: formData.password || null
          }
        );
        if (updateResult?.passwordUpdateRequiresBackend) {
          addToast(
            'warning',
            'Profil & Peran Disimpan • Kata Sandi Belum Berubah',
            `Data ${formData.full_name} berhasil diperbarui, tetapi pengubahan kata sandi akun lain langsung memerlukan migrasi SQL 0010_admin_update_user_credentials.sql (atau Edge Function admin-update-user) di Supabase.`,
            { duration: 11000 }
          );
        } else {
          const pwdMsg = updateResult?.passwordUpdated
            ? ' dan kata sandi baru telah disimpan.'
            : ' berhasil diperbarui.';
          addToast('success', 'Profil Akun Diperbarui', `${formData.full_name}${pwdMsg}`);
        }
      } else {
        const createRes = await createUserViaEdgeFunction({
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
        if (createRes?.needsEmailConfirmation) {
          addToast(
            'warning',
            'Akun Dibuat • Perlu Konfirmasi Email',
            `${formData.full_name} terdaftar, namun verifikasi email Supabase Auth masih aktif. Konfirmasi email pengguna atau nonaktifkan "Confirm email" di Supabase Auth agar bisa langsung login.`,
            { duration: 9000 }
          );
        } else {
          addToast(
            'success',
            'Akun Pengguna Baru Dibuat',
            `${formData.full_name} telah didaftarkan ke sistem Sekolah Binekas.`
          );
        }
      }
      closeModal();
      await Promise.all([loadDirectory(), refreshMasterData()]);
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

  const openDeleteModal = (u) => {
    if (profile?.id && u.id === profile.id) {
      addToast(
        'warning',
        'Tidak Dapat Dihapus',
        'Akun yang sedang Anda gunakan untuk login tidak dapat dihapus sendiri.'
      );
      return;
    }
    setDeleteTarget(u);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    const target = deleteTarget;
    try {
      await deleteUserAccount(target.id);
      setUsers((prev) => prev.filter((x) => x.id !== target.id));
      setDeleteTarget(null);
      await refreshMasterData();
      addToast(
        'info',
        'Akun Pengguna Dihapus',
        `${target.full_name} (${target.email}) telah dihapus dari daftar akun sekolah.`
      );
    } catch (err) {
      addToast('error', 'Gagal Menghapus Akun', translateSupabaseError(err));
    } finally {
      setDeleting(false);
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
            Manajemen Data Guru &amp; Pengguna (5 Peran)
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
            <option value="semua">Semua Peran (5)</option>
            {LOGIN_ROLE_OPTIONS.map((r) => (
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
            <p className="text-sm font-semibold">Memuat daftar akun pengguna...</p>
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
                  const isSelf = Boolean(profile?.id && u.id === profile.id);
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

                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-bold border leading-none ${roleMeta.badgeClass}`}
                          >
                            {roleMeta.label}
                          </span>
                          {(u.classAssignments || []).map((ca) => (
                            <span
                              key={ca.id}
                              className="inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-bold leading-none bg-[#29ABE2]/15 text-[#0369A1]"
                            >
                              <GraduationCap className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{ca.classes?.name}</span>
                            </span>
                          ))}
                          {(u.childLinks || []).map((cl) => (
                            <span
                              key={cl.id}
                              className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold leading-snug bg-slate-100 text-slate-700"
                            >
                              Wali: {cl.students?.full_name}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center whitespace-nowrap gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border leading-none ${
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
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => openDeleteModal(u)}
                            title={
                              isSelf
                                ? 'Akun yang sedang digunakan login tidak dapat dihapus'
                                : `Hapus akun ${u.full_name}`
                            }
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                              isSelf
                                ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed opacity-60'
                                : 'border-[#E31E24]/30 bg-[#E31E24]/8 hover:bg-[#E31E24]/15 text-[#B91C1C] cursor-pointer'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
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

      {/* Daftar Guru & Akses Kelas Resmi (15 Kelas SD Binekas) */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
              Daftar Guru &amp; Akses Kelas (15 Kelas SD Binekas)
            </h2>
            <p className="text-xs text-slate-500">
              Untuk memberi akses guru ke kelas lain, klik <strong>Edit</strong> pada akun guru lalu centang kelas yang diampu, atau buat akun guru baru per kelas di bawah ini.
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25 shrink-0">
            {classes.length} Kelas Aktif
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Wali Kelas (Home Room)</th>
                <th className="py-3 px-4">Tim Kelas</th>
                <th className="py-3 px-4">Akun Guru Terdaftar</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {classes.map((cls) => {
                const meta = OFFICIAL_CLASS_TEACHERS[cls.name] || {};
                const assignedAccounts = users.filter((u) =>
                  (u.classAssignments || []).some((ca) => ca.class_id === cls.id)
                );
                return (
                  <tr key={cls.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-bold text-[#1E293B] whitespace-nowrap">
                      {cls.name}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-800">{cls.homeroom_teacher_name || meta.homeroom || '-'}</p>
                      {(cls.homeroom_phone || meta.phone) && (
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {cls.homeroom_phone || meta.phone}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[260px]">
                      {cls.class_team || meta.team || '-'}
                    </td>
                    <td className="py-3 px-4">
                      {assignedAccounts.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {assignedAccounts.map((acc) => (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => openEditModal(acc)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0099A8]/10 text-[#006F7A] border border-[#0099A8]/25 font-bold hover:bg-[#0099A8]/20 cursor-pointer"
                            >
                              <span>{acc.full_name}</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Belum ada akun tertaut</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openCreateTeacherForClass(cls, meta)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#0099A8]/35 bg-[#0099A8]/8 hover:bg-[#0099A8]/15 text-xs font-bold text-[#006F7A] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tambah Akun Guru</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
                    : 'Membuat akun pengguna baru beserta hak akses peran sekolah.'}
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
                      Email *
                    </label>
                    <input
                      id="u-email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                      placeholder="nama@email.com"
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

              {editingUser && (
                <div>
                  <label htmlFor="u-new-pass" className="block text-xs font-bold text-[#1E293B] mb-1">
                    Kata Sandi Baru (Opsional, min. 8 kar.)
                  </label>
                  <input
                    id="u-new-pass"
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
                    placeholder="Kosongkan jika tidak ingin mengubah kata sandi"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                  />
                  {errors.password && (
                    <p className="text-xs text-[#B91C1C] font-semibold mt-1">{errors.password}</p>
                  )}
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
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setFormData((p) => {
                        const isDefaultUnit =
                          !p.unit || Object.values(DEFAULT_UNIT_BY_ROLE).includes(p.unit);
                        return {
                          ...p,
                          role: nextRole,
                          unit: isDefaultUnit ? (DEFAULT_UNIT_BY_ROLE[nextRole] || '') : p.unit
                        };
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-semibold"
                  >
                    {LOGIN_ROLE_OPTIONS.map((r) => (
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
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#1E293B]">
                      Kelas yang Diampu ({formData.class_ids.length}/{classes.length}):
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((p) => ({ ...p, class_ids: classes.map((c) => c.id) }))
                        }
                        className="px-2.5 py-1 rounded-lg border border-[#0099A8]/35 bg-[#0099A8]/10 text-[11px] font-bold text-[#006F7A] cursor-pointer"
                      >
                        Pilih Semua Kelas
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, class_ids: [] }))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    </div>
                  </div>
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
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#1E293B]">
                      Tautkan Siswa (Anak) — Terpilih: {formData.student_ids.length}
                    </p>
                    {studentLinkSearch && (
                      <button
                        type="button"
                        onClick={() => setStudentLinkSearch('')}
                        className="text-[11px] font-bold text-[#006F7A] hover:underline cursor-pointer"
                      >
                        Reset Cari
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="text"
                      value={studentLinkSearch}
                      onChange={(e) => setStudentLinkSearch(e.target.value)}
                      placeholder="Cari nama siswa, NIS, atau nama kelas..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-[#F8FAFC]">
                    {(() => {
                      const sq = studentLinkSearch.toLowerCase().trim();
                      const filtered = sq
                        ? students.filter(
                            (st) =>
                              (st.full_name || '').toLowerCase().includes(sq) ||
                              (st.nis || '').toLowerCase().includes(sq) ||
                              (st.classes?.name || '').toLowerCase().includes(sq)
                          )
                        : students;

                      if (filtered.length === 0) {
                        return (
                          <p className="col-span-full text-center text-xs text-slate-400 py-4">
                            Tidak ada siswa yang cocok dengan "{studentLinkSearch}".
                          </p>
                        );
                      }

                      return filtered.map((st) => {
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
                      });
                    })()}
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

      {/* Modal Konfirmasi Hapus Akun */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-delete-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E31E24]/12 text-[#B91C1C] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="user-delete-title" className="font-display font-extrabold text-base text-[#1E293B]">
                  Hapus Akun Pengguna?
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tindakan ini menghapus profil dan akses masuk akun secara permanen.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-1 text-xs">
              <p className="font-bold text-[#1E293B] text-sm">{deleteTarget.full_name}</p>
              <p className="text-slate-600">{deleteTarget.email}</p>
              <p className="text-slate-500">
                Peran: <span className="font-bold">{getRoleConfig(deleteTarget.role).label}</span>
              </p>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Penugasan kelas wali kelas maupun tautan orang tua–siswa milik akun ini akan ikut dilepas,
              sedangkan riwayat absensi siswa tetap aman tersimpan.
            </p>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Hapus Akun</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
