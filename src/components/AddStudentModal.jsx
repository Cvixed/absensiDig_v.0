import React, { useState, useEffect } from 'react';
import { UserPlus, X, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { formatPhaseLabel } from '../constants/schoolConfig';

/**
 * Modal Tambah Siswa Satuan (Manual) untuk Guru / Wali Kelas, Admin TU, dan Admin IT.
 * Menyimpan langsung ke `public.students` di Supabase.
 */
export default function AddStudentModal({ isOpen, onClose, defaultClassId = '' }) {
  const { classes, handleCreateStudent } = useSchool();

  const [nis, setNis] = useState('');
  const [nisn, setNisn] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState('L');
  const [classId, setClassId] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const initialClass =
      defaultClassId && defaultClassId !== 'semua'
        ? defaultClassId
        : classes[0]?.id || '';
    setClassId(initialClass);
    setNis('');
    setNisn('');
    setFullName('');
    setGender('L');
    setMedicalNotes('');
    setEmergencyContactName('');
    setEmergencyContactPhone('');
    setErrors({});
  }, [isOpen, defaultClassId, classes]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const validate = () => {
    const next = {};
    if (!classId) next.classId = 'Pilih kelas siswa terlebih dahulu.';
    if (!nis.trim()) next.nis = 'NIS wajib diisi.';
    if (!fullName.trim()) next.fullName = 'Nama lengkap siswa wajib diisi.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || saving) return;

    setSaving(true);
    const res = await handleCreateStudent({
      nis,
      nisn,
      fullName,
      gender,
      classId,
      medicalNotes,
      emergencyContactName,
      emergencyContactPhone
    });
    setSaving(false);

    if (res.ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-student-title"
        className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full max-h-[92dvh] overflow-y-auto"
      >
        <div className="px-5 py-4 bg-[#0099A8] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5" aria-hidden="true" />
            <div>
              <h2 id="add-student-title" className="font-display font-extrabold text-base sm:text-lg">
                Tambah Siswa Satuan
              </h2>
              <p className="text-xs text-white/85">
                Tambahkan data siswa secara manual langsung ke database kelas
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Tutup jendela tambah siswa"
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="st-class" className="block text-xs font-bold text-[#1E293B] mb-1">
                Kelas *
              </label>
              <select
                id="st-class"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-semibold text-[#1E293B] cursor-pointer"
              >
                <option value="">-- Pilih Kelas --</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatPhaseLabel(c.phase)})
                  </option>
                ))}
              </select>
              {errors.classId && (
                <p className="text-xs text-[#B91C1C] font-semibold mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  {errors.classId}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="st-nis" className="block text-xs font-bold text-[#1E293B] mb-1">
                NIS *
              </label>
              <input
                id="st-nis"
                type="text"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="Contoh: 202601001"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-mono tabular-nums"
              />
              {errors.nis && (
                <p className="text-xs text-[#B91C1C] font-semibold mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  {errors.nis}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="st-nisn" className="block text-xs font-bold text-[#1E293B] mb-1">
                NISN (Opsional)
              </label>
              <input
                id="st-nisn"
                type="text"
                value={nisn}
                onChange={(e) => setNisn(e.target.value)}
                placeholder="10 digit NISN"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-mono tabular-nums"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="st-name" className="block text-xs font-bold text-[#1E293B] mb-1">
                Nama Lengkap Siswa *
              </label>
              <input
                id="st-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama lengkap sesuai akta / daftar kelas"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm"
              />
              {errors.fullName && (
                <p className="text-xs text-[#B91C1C] font-semibold mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  {errors.fullName}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="st-gender" className="block text-xs font-bold text-[#1E293B] mb-1">
                Jenis Kelamin *
              </label>
              <select
                id="st-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm font-semibold cursor-pointer"
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>

            <div>
              <label htmlFor="st-med" className="block text-xs font-bold text-[#1E293B] mb-1">
                Catatan Medis (Opsional)
              </label>
              <input
                id="st-med"
                type="text"
                value={medicalNotes}
                onChange={(e) => setMedicalNotes(e.target.value)}
                placeholder="Alergi / riwayat UKS..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm"
              />
            </div>

            <div>
              <label htmlFor="st-parent" className="block text-xs font-bold text-[#1E293B] mb-1">
                Nama Orang Tua / Wali (Opsional)
              </label>
              <input
                id="st-parent"
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="Bapak / Ibu..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm"
              />
            </div>

            <div>
              <label htmlFor="st-phone" className="block text-xs font-bold text-[#1E293B] mb-1">
                No. HP / WhatsApp (Opsional)
              </label>
              <input
                id="st-phone"
                type="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                placeholder="6281234567890"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0099A8] hover:bg-[#007E8B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Simpan Siswa</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
