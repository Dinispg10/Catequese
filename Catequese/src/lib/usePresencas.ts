import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { Aluno, Presenca, PresencaMensal } from './types';
import type { SlotKey } from './presencas';

export interface PresencaRow extends PresencaMensal {
  aluno_nome: string;
}

interface Filtros {
  anoAtivo: number | undefined;
  catequista: string;
  anoCatecismo: string;
}

/** Cria as linhas de presenças que faltam para os alunos (só os que têm ano de catecismo). */
async function ensurePresencas(alunos: Aluno[]) {
  const payload = alunos
    .filter((aluno) => aluno.ano_catecismo !== null)
    .map((aluno) => ({
      aluno_id: aluno.id,
      ano_matricula: aluno.ano_matricula,
      catequista_id: aluno.catequista_id,
      ano_catecismo: aluno.ano_catecismo
    }));
  if (payload.length === 0) return;
  await supabase.from('presencas_mensais').upsert(payload, { onConflict: 'aluno_id,ano_matricula,ano_catecismo' });
}

/**
 * As presenças do ano ativo, usadas no computador (tabela do ano todo) e no telemóvel
 * (uma sessão de cada vez). Atualiza sozinho quando alguém muda presenças noutro aparelho.
 */
export function usePresencas({ anoAtivo, catequista, anoCatecismo }: Filtros) {
  const [rows, setRows] = useState<PresencaRow[]>([]);
  const [loading, setLoading] = useState(false);
  const refreshTimeout = useRef<number | null>(null);

  // Só o ano ativo: os anos anteriores consultam-se nas Listagens.
  const carregar = useCallback(async (criarEmFalta: boolean) => {
    if (anoAtivo === undefined) return;
    let alunosQuery = supabase.from('alunos').select('*').eq('ano_matricula', anoAtivo);
    if (catequista) alunosQuery = alunosQuery.eq('catequista_id', catequista);
    if (anoCatecismo) alunosQuery = alunosQuery.eq('ano_catecismo', Number(anoCatecismo));
    const { data: alunosData } = await alunosQuery;
    const alunos = alunosData ?? [];

    if (criarEmFalta) await ensurePresencas(alunos);

    let presencasQuery = supabase.from('presencas_mensais').select('*').eq('ano_matricula', anoAtivo);
    if (catequista) presencasQuery = presencasQuery.eq('catequista_id', catequista);
    if (anoCatecismo) presencasQuery = presencasQuery.eq('ano_catecismo', Number(anoCatecismo));
    const { data: presencasData } = await presencasQuery;

    const nomes = new Map(alunos.map((aluno) => [aluno.id, aluno.nome_aluno]));
    setRows(
      (presencasData ?? [])
        .map((presenca) => ({ ...presenca, aluno_nome: nomes.get(presenca.aluno_id) ?? 'Sem nome' }))
        .sort((a, b) => a.aluno_nome.localeCompare(b.aluno_nome, 'pt'))
    );
  }, [anoAtivo, catequista, anoCatecismo]);

  useEffect(() => {
    setLoading(true);
    carregar(true).finally(() => setLoading(false));
  }, [carregar]);

  useEffect(() => {
    const channel = supabase
      .channel('presencas-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'presencas_mensais' }, () => {
        if (refreshTimeout.current) window.clearTimeout(refreshTimeout.current);
        refreshTimeout.current = window.setTimeout(() => carregar(false), 300);
      })
      .subscribe();
    return () => {
      if (refreshTimeout.current) window.clearTimeout(refreshTimeout.current);
      supabase.removeChannel(channel);
    };
  }, [carregar]);

  /** Muda uma sessão de vários alunos de uma vez. Atualização otimista; se falhar, volta a ler. */
  const marcar = useCallback(async (ids: string[], slot: SlotKey, valor: Presenca) => {
    if (!ids.length) return;
    const alvo = new Set(ids);
    setRows((prev) => prev.map((row) => (alvo.has(row.id) ? { ...row, [slot]: valor } : row)));
    const { error } = await supabase.from('presencas_mensais').update({ [slot]: valor }).in('id', ids);
    if (error) carregar(false);
  }, [carregar]);

  return { rows, loading, marcar };
}
