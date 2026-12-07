/**
 * Menormalkan nomor telepon / WhatsApp Indonesia ke format internasional `628...`
 * tanpa karakter non-digit. Mengembalikan `null` jika nomor kosong atau tidak valid.
 */
export function normalizeWhatsAppPhone(rawPhone) {
  if (!rawPhone) return null;
  const trimmed = String(rawPhone).trim();
  if (!trimmed || trimmed === '-') return null;

  const digits = trimmed.replace(/\D/g, '');
  if (!digits || digits.length < 8) return null;

  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

/**
 * Menentukan kontak orang tua / wali terbaik dari data siswa (`student_parents` dan fallback kontak darurat).
 */
export function resolveStudentParentContact(student) {
  if (!student) {
    return {
      parentId: null,
      parentName: 'Orang Tua / Wali',
      phone: null,
      hasPhone: false,
      receiveWhatsApp: true,
      source: 'none'
    };
  }

  const links = Array.isArray(student.student_parents) ? student.student_parents : [];

  const withPhone = links
    .map((link) => ({
      link,
      phone: normalizeWhatsAppPhone(link?.profiles?.phone)
    }))
    .filter((item) => Boolean(item.phone));

  const preferredWaPrimary = withPhone.find(
    ({ link }) => link.receive_whatsapp !== false && link.is_primary_contact
  );
  const preferredWaAny = withPhone.find(({ link }) => link.receive_whatsapp !== false);
  const anyLinkedPhone = withPhone[0];

  const matched = preferredWaPrimary || preferredWaAny || anyLinkedPhone || null;
  if (matched) {
    const profile = matched.link.profiles || {};
    return {
      parentId: profile.id || matched.link.parent_id || null,
      parentName: profile.full_name || student.emergency_contact_name || 'Orang Tua / Wali',
      phone: matched.phone,
      hasPhone: true,
      receiveWhatsApp: matched.link.receive_whatsapp !== false,
      source: 'student_parents'
    };
  }

  const primaryLink = links.find((l) => l.is_primary_contact) || links[0] || null;
  const fallbackPhone = normalizeWhatsAppPhone(student.emergency_contact_phone);

  return {
    parentId: primaryLink?.profiles?.id || primaryLink?.parent_id || null,
    parentName:
      primaryLink?.profiles?.full_name || student.emergency_contact_name || 'Orang Tua / Wali',
    phone: fallbackPhone,
    hasPhone: Boolean(fallbackPhone),
    receiveWhatsApp: primaryLink ? primaryLink.receive_whatsapp !== false : true,
    source: fallbackPhone ? 'emergency_contact' : 'none'
  };
}

/**
 * Membentuk URL WhatsApp Web / App (`https://wa.me/...`) dengan pesan terenkode.
 */
export function buildWhatsAppUrl(phone, message = '') {
  const normalized = normalizeWhatsAppPhone(phone);
  if (!normalized) return null;
  const text = String(message || '').trim();
  return text
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${normalized}`;
}
