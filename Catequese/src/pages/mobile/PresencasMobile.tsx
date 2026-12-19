import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchCatequistas } from '../../lib/api';
import { useAnoAtivo } from '../../lib/anoAtivo';
import { opcoesAtivas } from '../../lib/format';
import { months, type SlotKey } from '../../lib/presencas';
import { usePresencas } from '../../lib/usePresencas';

const mesDoSlot: Record<number, string> = { 9: 'out', 10: 'nov', 11: 'dez', 0: 'jan', 1: 'fev', 2: 'mar', 3: 'abr', 4: 'mai', 5: 'jun' };

/** A sessão de hoje: o mês atual, 1ª quinzena até dia 15. Fora do ano catequético, outubro. */
function sessaoDeHoje(): SlotKey {
  const hoje = new Date();
  const mes = mesDoSlot[hoje.getMonth()] ?? 'out';
  return `${mes}_${hoje.getDate() <= 15 ? 1 : 2}` as SlotKey;
}

const lerCatequista = () => {
  try {
    return localStorage.getItem('m-catequista') ?? '';
  } catch {
    return '';
  }
};

/** Presenças no telemóvel: uma sessão de cada vez, com botões grandes. */
export default function PresencasMobile() {
  const { anoAtivo } = useAnoAtivo();
  const [catequista, setCatequistaState] = useState(lerCatequista);
  const [slot, setSlot] = useState<SlotKey>(sessaoDeHoje);
  const { data: catequistas = [] } = useQuery({ queryKey: ['catequistas'], queryFn: fetchCatequistas });
  const { rows, loading, marcar } = usePresencas({ anoAtivo, catequista, anoCatecismo: '' });

  // O catequista fica lembrado neste telemóvel: normalmente é sempre o mesmo.
  const setCatequista = (valor: string) => {
    setCatequistaState(valor);
    try {
      localStorage.setItem('m-catequista', valor);
    } catch {
      // sem armazenamento: só não fica lembrado
    }
  };

  const [mesAtual, numSessao] = slot.split('_') as [string, '1' | '2'];

  // O mês escolhido fica sempre à vista na fila que desliza (em abril estaria escondido à direita).
  const mesesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    mesesRef.current?.querySelector('.m-mes--ativo')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [mesAtual]);
  const presentes = rows.filter((r) => r[slot] === true).length;
  const faltas = rows.filter((r) => r[slot] === false).length;
  const porMarcar = rows.filter((r) => r[slot] === null || r[slot] === undefined);

  return (
    <div className="m-pagina">
      <h1 className="m-titulo">Presenças {anoAtivo}</h1>

      <label className="field">
        <span>Catequista</span>
        <select value={catequista} onChange={(e) => setCatequista(e.target.value)}>
          <option value="">Todos</option>
          {opcoesAtivas(catequistas, catequista).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>

      {/* Escolher a sessão: o mês (desliza para o lado) e a 1ª ou 2ª quinzena. */}
      <div className="m-meses" ref={mesesRef}>
        {months.map((m) => {
          const chave = m.slots[0].split('_')[0];
          return (
            <button
              key={m.label}
              type="button"
              className={`m-mes${chave === mesAtual ? ' m-mes--ativo' : ''}`}
              onClick={() => setSlot(`${chave}_${numSessao}` as SlotKey)}
            >
              {m.label}
            </button>
          );
        })}
      </div>
      <div className="m-segmento">
        {(['1', '2'] as const).map((n) => (
          <button
            key={n}
            type="button"
            className={n === numSessao ? 'ativo' : ''}
            onClick={() => setSlot(`${mesAtual}_${n}` as SlotKey)}
          >
            {n}ª sessão
          </button>
        ))}
      </div>

      <div className="m-resumo">
        <span><b className="m-cor-presente">{presentes}</b> presentes</span>
        <span><b className="m-cor-falta">{faltas}</b> faltas</span>
        <span><b>{porMarcar.length}</b> por marcar</span>
      </div>

      {porMarcar.length > 0 && (
        <button
          type="button"
          className="button m-botao-largo"
          onClick={() => marcar(porMarcar.map((r) => r.id), slot, true)}
        >
          Marcar os {porMarcar.length} por marcar como presentes
        </button>
      )}

      {loading ? (
        <div className="table-state"><div className="spinner" /><span>A carregar…</span></div>
      ) : rows.length === 0 ? (
        <div className="table-state">
          <span>
            Sem alunos{catequista ? ' para este catequista' : ''}. Os alunos só aparecem aqui depois de terem o ano de
            catecismo preenchido na ficha.
          </span>
        </div>
      ) : (
        <ul className="m-lista">
          {rows.map((row) => {
            const valor = row[slot] ?? null;
            return (
              <li key={row.id} className="m-aluno">
                <div className="m-aluno-nome">
                  {row.aluno_nome}
                  {row.ano_catecismo && <small>{row.ano_catecismo}º ano</small>}
                </div>
                <div className="m-pbotoes">
                  {/* Tocar no estado que já está escolhido volta a "por marcar". */}
                  <button
                    type="button"
                    className={`m-pbtn m-pbtn--presente${valor === true ? ' ativo' : ''}`}
                    onClick={() => marcar([row.id], slot, valor === true ? null : true)}
                    aria-label={`${row.aluno_nome}: presente`}
                  >
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="2.5 8 6 11.5 13.5 4" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={`m-pbtn m-pbtn--falta${valor === false ? ' ativo' : ''}`}
                    onClick={() => marcar([row.id], slot, valor === false ? null : false)}
                    aria-label={`${row.aluno_nome}: falta`}
                  >
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="4.5" y1="4.5" x2="11.5" y2="11.5" /><line x1="11.5" y1="4.5" x2="4.5" y2="11.5" />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
