import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAnoAtivo } from './api';
import { supabase } from './supabase';

/**
 * O ano catequético em que se está a trabalhar. Matrículas e Presenças mostram só
 * este ano; os anteriores ficam em "Anos anteriores".
 */
export function useAnoAtivo() {
  const { data, isLoading, error } = useQuery({ queryKey: ['configuracao'], queryFn: fetchAnoAtivo, staleTime: Infinity });
  return { anoAtivo: data, loading: isLoading, error };
}

/** Quando outro aparelho começa um ano novo, este muda logo também. Usar uma vez, na moldura da app. */
export function useSincronizarAno() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel('configuracao-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'configuracao' }, () => {
        queryClient.invalidateQueries({ queryKey: ['configuracao'] });
        queryClient.invalidateQueries({ queryKey: ['alunos'] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
}
