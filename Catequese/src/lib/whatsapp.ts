import { openUrl } from '@tauri-apps/plugin-opener';

export type NumeroWhatsApp = { numero: string } | { erro: string };

/**
 * Converte o telemóvel da ficha num número para o WhatsApp (só algarismos, com
 * indicativo: 351912345678). Aceita "912 345 678", "+351 912345678", "00351…" e,
 * se a ficha tiver dois números ("912… / 934…"), usa o primeiro.
 */
export function numeroWhatsApp(telemovel: string | null): NumeroWhatsApp {
  const primeiro = (telemovel ?? '').split(/[\/,;]|\bou\b|\be\b/i).map((p) => p.trim()).find(Boolean);
  if (!primeiro) return { erro: 'Sem telemóvel na ficha' };

  let digitos = primeiro.replace(/[^\d+]/g, '');
  if (digitos.startsWith('+')) digitos = digitos.slice(1);
  else if (digitos.startsWith('00')) digitos = digitos.slice(2);
  else if (digitos.length === 9) digitos = '351' + digitos;
  digitos = digitos.replace(/\D/g, '');

  if (digitos.startsWith('351')) {
    const nacional = digitos.slice(3);
    if (nacional.length !== 9) return { erro: 'Número com algarismos a mais ou a menos' };
    if (nacional.startsWith('2')) return { erro: 'Parece um telefone fixo' };
    if (!nacional.startsWith('9')) return { erro: 'Não parece um telemóvel' };
    return { numero: digitos };
  }
  // Números estrangeiros: aceita-se qualquer número com indicativo e tamanho plausível.
  if (digitos.length < 10 || digitos.length > 15) return { erro: 'Número com algarismos a mais ou a menos' };
  return { numero: digitos };
}

/** 351912345678 → +351 912 345 678 */
export function formatarNumero(numero: string) {
  if (numero.startsWith('351') && numero.length === 12) {
    const n = numero.slice(3);
    return `+351 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
  }
  return `+${numero}`;
}

export const linkWhatsApp = (numero: string, mensagem?: string) =>
  `https://wa.me/${numero}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`;

/** Abre um link fora da app: no programa de computador pelo sistema, no telemóvel num separador novo. */
export async function abrirLink(url: string) {
  if ('__TAURI_INTERNALS__' in window) {
    await openUrl(url);
  } else {
    window.open(url, '_blank', 'noopener');
  }
}
