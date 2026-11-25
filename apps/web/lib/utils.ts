import axios from "axios";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { id as idLocale } from "date-fns/locale";

export { cn } from "cn";

export const ENTRY_REVEAL_CLASS =
  "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:animation-duration-700 motion-safe:fill-mode-[both] motion-safe:[animation-timing-function:cubic-bezier(0.32,0.72,0,1)]";

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(+1);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(
  value?: string | null,
  pattern = "dd MMM yyyy",
): string {
  if (!value) return "-";
  const date = parseISO(value);
  if (Number.isNaN(date.getTime())) return "-";
  return format(date, pattern, { locale: idLocale });
}

export function countNights(checkIn: string, checkOut: string): number {
  const nights = differenceInCalendarDays(
    parseISO(checkOut),
    parseISO(checkIn),
  );
  return Number.isNaN(nights) ? 0 : Math.max(0, nights);
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safe)}%`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("id-ID").format(safe);
}

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";
export type StatusMeta = { label: string; variant: BadgeVariant };

const RESERVATION_STATUS: Record<string, StatusMeta> = {
  pending: { label: "Menunggu", variant: "outline" },
  pending_payment: { label: "Menunggu pembayaran", variant: "outline" },
  confirmed: { label: "Terkonfirmasi", variant: "default" },
  checked_in: { label: "Sedang menginap", variant: "default" },
  checked_out: { label: "Selesai", variant: "secondary" },
  cancelled: { label: "Dibatalkan", variant: "destructive" },
};

const PAYMENT_STATUS: Record<string, StatusMeta> = {
  pending: { label: "Menunggu", variant: "outline" },
  paid: { label: "Lunas", variant: "default" },
  failed: { label: "Gagal", variant: "destructive" },
  expired: { label: "Kedaluwarsa", variant: "secondary" },
};

export function reservationStatusMeta(status: string): StatusMeta {
  return RESERVATION_STATUS[status] ?? { label: status, variant: "outline" };
}

export function paymentStatusMeta(status: string): StatusMeta {
  return PAYMENT_STATUS[status] ?? { label: status, variant: "outline" };
}

const REFUND_STATUS: Record<string, StatusMeta> = {
  pending: { label: "Menunggu", variant: "outline" },
  approved: { label: "Disetujui", variant: "default" },
  rejected: { label: "Ditolak", variant: "destructive" },
};

export function refundStatusMeta(status: string): StatusMeta {
  return REFUND_STATUS[status] ?? { label: status, variant: "outline" };
}

const API_ERROR_MESSAGES: Record<number, string> = {
  400: "Data yang dikirim tidak valid. Periksa kembali isian Anda.",
  401: "Sesi Anda sudah berakhir. Silakan masuk kembali.",
  403: "Anda tidak memiliki akses untuk tindakan ini.",
  404: "Data yang diminta tidak ditemukan.",
  409: "Permintaan tidak dapat diproses karena data sudah berubah.",
  429: "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.",
};

export function getApiErrorStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function getApiErrorMessage(
  error: unknown,
  overrides?: Partial<Record<number, string>>,
): string {
  const status = getApiErrorStatus(error);

  if (status && overrides?.[status]) {
    return overrides[status] as string;
  }

  if (status && API_ERROR_MESSAGES[status]) {
    return API_ERROR_MESSAGES[status];
  }

  if (status && status >= 500) {
    return "Server sedang bermasalah. Coba lagi nanti.";
  }

  return "Permintaan gagal. Periksa koneksi, lalu coba lagi.";
}
