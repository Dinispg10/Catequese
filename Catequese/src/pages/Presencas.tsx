import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Presenca } from '../lib/types';
import { fetchCatequistas } from '../lib/api';
import { anoCatecismoOptions, iniciais, opcoesAtivas } from '../lib/format';
import { useAnoAtivo } from '../lib/anoAtivo';
import { months, totalPresencas, type SlotKey } from '../lib/presencas';
import { usePresencas } from '../lib/usePresencas';
import ChipSelect from '../components/ChipSelect';
import PresencaCell from '../components/PresencaCell';

export default function Presencas() {
  const [filterCatequista, setFilterCatequista] = useState('');
  const [filterAnoCatecismo, setFilterAnoCatecismo] = useState('');

  const { data: catequistas = [] } = useQuery({ queryKey: ['catequistas'], queryFn: fetchCatequistas });
  const { anoAtivo } = useAnoAtivo();
  const { rows, loading, marcar } = usePresencas({ anoAtivo, catequista: filterCatequista, anoCatecismo: filterAnoCatecismo });

  const handleToggle = (id: string, slot: SlotKey, value: Presenca) => marcar([id], slot, value);

  // Carregar no cabeçalho de uma sessão marca todos presentes; se já estavam todos,
  // volta a pôr a sessão toda por marcar.
  const marcarSessao = (slot: SlotKey) => {
    if (!filterCatequista || !rows.length) return;
    const valor: Presenca = rows.every((row) => row[slot] === true) ? null : true;
    marcar(rows.map((row) => row.id), slot, valor);
  };

  const catequistaOptions = useMemo(() => opcoesAtivas(catequistas, filterCatequista), [catequistas, filterCatequista]);

  const presentesPorSessao = (slot: SlotKey) => rows.filter((row) => row[slot] === true).length;

  const temFiltros = Boolean(filterCatequista || filterAnoCatecismo);
  const limparFiltros = () => {
    setFilterCatequista('');
    setFilterAnoCatecismo('');
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Mapa de Presenças {anoAtivo}</h1>
          <p className="page-subtitle">
            Carrega num quadrado para marcar a presença. Com um catequista escolhido, carregar em "1ª" ou "2ª" marca a sessão toda.
          </p>
        </div>
      </header>

      <div className="chips">
        <ChipSelect label="Catequista" value={filterCatequista} onChange={setFilterCatequista} options={catequistaOptions} />
        <ChipSelect label="Catecismo" value={filterAnoCatecismo} onChange={setFilterAnoCatecismo} options={anoCatecismoOptions} />
        {temFiltros && (
          <button type="button" className="chip-clear" onClick={limparFiltros}>
            Limpar filtros
          </button>
        )}
      </div>

      <section className="card card--flush">
        <div className="card-toolbar">
          <span className="defn-card-title">
            {loading ? 'A carregar…' : `${rows.length} aluno${rows.length !== 1 ? 's' : ''}`}
          </span>
          <div className="presenca-legend">
            <span className="presenca-legend-item"><PresencaCell valor={null} /> Por marcar</span>
            <span className="presenca-legend-item"><PresencaCell valor /> Presente</span>
            <span className="presenca-legend-item"><PresencaCell valor={false} /> Falta</span>
          </div>
        </div>

        {loading ? (
          <div className="table-state">
            <div className="spinner" />
            <span>A carregar presenças…</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="table-state">
            <svg viewBox="0 0 48 48" fill="none" width="40" height="40">
              <rect x="6" y="10" width="36" height="28" rx="4" stroke="currentColor" strokeWidth="2" />
              <path d="M6 18h36" stroke="currentColor" strokeWidth="2" />
              <path d="M16 28h16M16 34h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>Nenhum aluno com estes filtros. Os alunos só aparecem aqui depois de terem o ano de catecismo preenchido.</span>
          </div>
        ) : (
          <div className="table-scroll presenca-scroll">
            <table className="table presenca-table">
              <thead>
                <tr>
                  <th>Aluno</th>
                  {months.map((m) => (
                    <th key={m.label} className="center presenca-month-header">
                      <div>{m.label}</div>
                      <div className="presenca-slot-pair">
                        {m.slots.map((slot, i) => (
                          <button
                            key={slot}
                            type="button"
                            className="sessao-btn"
                            onClick={() => marcarSessao(slot)}
                            disabled={!filterCatequista}
                            title={filterCatequista ? 'Marcar a sessão toda' : 'Escolhe um catequista para marcar a sessão toda'}
                          >
                            {i + 1}ª
                          </button>
                        ))}
                      </div>
                    </th>
                  ))}
                  <th className="center">Total</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="aluno-cell">
                        <span className="avatar avatar--sm">{iniciais(row.aluno_nome)}</span>
                        <div>
                          <div className="aluno-nome">{row.aluno_nome}</div>
                          {row.ano_catecismo && <div className="cell-sub">{row.ano_catecismo}º ano</div>}
                        </div>
                      </div>
                    </td>
                    {months.map((m) => (
                      <td key={m.label} className="center presenca-month-cell">
                        <div className="presenca-slot-pair">
                          {m.slots.map((slot) => (
                            <PresencaCell
                              key={slot}
                              valor={row[slot] ?? null}
                              onChange={(v) => handleToggle(row.id, slot, v)}
                            />
                          ))}
                        </div>
                      </td>
                    ))}
                    <td className="center">
                      <span className="presenca-total">{totalPresencas(row)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="presenca-foot-label">Presentes</td>
                  {months.map((m) => (
                    <td key={m.label} className="center presenca-month-cell">
                      <div className="presenca-slot-pair">
                        {m.slots.map((slot) => (
                          <span key={slot} className="presenca-foot-count">{presentesPorSessao(slot) || ''}</span>
                        ))}
                      </div>
                    </td>
                  ))}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
