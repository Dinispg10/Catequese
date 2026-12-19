import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Aluno, SimpleEntity } from '../../lib/types';
import { fetchAlunos, fetchCatequistas, fetchCentros, fetchEscolas, fetchParoquias } from '../../lib/api';
import { useAnoAtivo } from '../../lib/anoAtivo';
import { formatDate, iniciais, idade, join, opcoesAtivas } from '../../lib/format';
import { formatarNumero, linkWhatsApp, numeroWhatsApp } from '../../lib/whatsapp';

const nomeDe = (lista: SimpleEntity[], id: string | null) => (id && lista.find((i) => i.id === id)?.nome) || '';

function Linha({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <div className="m-ficha-linha">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

/** A ficha de um aluno, só para consulta, com o telefone pronto a ligar ou a abrir no WhatsApp. */
function Ficha({ aluno, listas, onVoltar }: {
  aluno: Aluno;
  listas: { catequistas: SimpleEntity[]; centros: SimpleEntity[]; escolas: SimpleEntity[]; paroquias: SimpleEntity[] };
  onVoltar: () => void;
}) {
  const anos = idade(aluno.data_nascimento);
  const whatsapp = numeroWhatsApp(aluno.telemovel);

  // O botão "voltar" do telemóvel fecha a ficha em vez de sair da app. Só uma entrada
  // no histórico por ficha aberta, mesmo que o ecrã se volte a desenhar.
  const onVoltarRef = useRef(onVoltar);
  onVoltarRef.current = onVoltar;
  useEffect(() => {
    window.history.pushState({ ficha: true }, '');
    const aoVoltar = () => onVoltarRef.current();
    window.addEventListener('popstate', aoVoltar);
    return () => window.removeEventListener('popstate', aoVoltar);
  }, []);

  return (
    <div className="m-pagina">
      <button type="button" className="m-voltar" onClick={() => window.history.back()}>
        ‹ Alunos
      </button>

      <div className="m-ficha-topo">
        <span className="avatar">{iniciais(aluno.nome_aluno)}</span>
        <div>
          <h1 className="m-titulo">{aluno.nome_aluno}</h1>
          <div className="cell-sub">
            {join([aluno.ano_catecismo ? `${aluno.ano_catecismo}º ano` : null, nomeDe(listas.catequistas, aluno.catequista_id)])}
          </div>
        </div>
      </div>

      {aluno.telemovel && (
        <div className="m-acoes">
          <a className="button m-botao-largo" href={`tel:${aluno.telemovel.replace(/[^\d+]/g, '')}`}>Ligar</a>
          {'numero' in whatsapp && (
            <a className="button secondary m-botao-largo" href={linkWhatsApp(whatsapp.numero)} target="_blank" rel="noopener">
              WhatsApp
            </a>
          )}
        </div>
      )}

      <section className="card m-ficha-secao">
        <div className="section-title">Contactos</div>
        <Linha label="Encarregado">{aluno.encarregado_nome}</Linha>
        <Linha label="Telemóvel">{'numero' in whatsapp ? formatarNumero(whatsapp.numero) : aluno.telemovel}</Linha>
        <Linha label="Email">{aluno.email && <a href={`mailto:${aluno.email}`}>{aluno.email}</a>}</Linha>
        <Linha label="Morada">{join([aluno.morada, join([aluno.codigo_postal, aluno.localidade], ' ')], ', ')}</Linha>
      </section>

      <section className="card m-ficha-secao">
        <div className="section-title">Família</div>
        <Linha label="Pai">{aluno.nome_pai}</Linha>
        <Linha label="Mãe">{aluno.nome_mae}</Linha>
      </section>

      <section className="card m-ficha-secao">
        <div className="section-title">Dados pessoais</div>
        <Linha label="Nascimento">{join([formatDate(aluno.data_nascimento), anos !== null ? `${anos} anos` : null])}</Linha>
        <Linha label="Naturalidade">{aluno.naturalidade}</Linha>
        <Linha label="Batizado">
          {aluno.batizado ? join(['Sim', formatDate(aluno.data_batismo), aluno.lugar_batismo]) : 'Não'}
        </Linha>
      </section>

      <section className="card m-ficha-secao">
        <div className="section-title">Matrícula {aluno.ano_matricula}</div>
        <Linha label="Nº">{aluno.nr_matricula}</Linha>
        <Linha label="Centro">{nomeDe(listas.centros, aluno.centro_id)}</Linha>
        <Linha label="Paróquia">{nomeDe(listas.paroquias, aluno.paroquia_id)}</Linha>
        <Linha label="Escola">{join([nomeDe(listas.escolas, aluno.escola_id), aluno.ano_escolar ? `${aluno.ano_escolar}º ano` : null])}</Linha>
      </section>
    </div>
  );
}

/** Consulta de alunos no telemóvel: pesquisa e ficha só de leitura (editar faz-se no computador). */
export default function AlunosMobile() {
  const { anoAtivo } = useAnoAtivo();
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [catequista, setCatequista] = useState('');
  const [aberto, setAberto] = useState<Aluno | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchDebounced(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { data: catequistas = [] } = useQuery({ queryKey: ['catequistas'], queryFn: fetchCatequistas });
  const { data: centros = [] } = useQuery({ queryKey: ['centros'], queryFn: fetchCentros });
  const { data: escolas = [] } = useQuery({ queryKey: ['escolas'], queryFn: fetchEscolas });
  const { data: paroquias = [] } = useQuery({ queryKey: ['paroquias'], queryFn: fetchParoquias });
  const { data: alunos = [], isLoading } = useQuery({
    queryKey: ['alunos', 'mobile', { anoAtivo, catequista, searchDebounced }],
    queryFn: () => fetchAlunos({ ano_matricula: anoAtivo, catequista_id: catequista || undefined, search: searchDebounced }),
    enabled: anoAtivo !== undefined
  });

  if (aberto) {
    return <Ficha aluno={aberto} listas={{ catequistas, centros, escolas, paroquias }} onVoltar={() => setAberto(null)} />;
  }

  const ordenados = [...alunos].sort((a, b) => a.nome_aluno.localeCompare(b.nome_aluno, 'pt'));

  return (
    <div className="m-pagina">
      <h1 className="m-titulo">Alunos {anoAtivo}</h1>

      <div className="search-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Aluno, pais ou telemóvel…" type="search" />
      </div>

      <label className="field">
        <span>Catequista</span>
        <select value={catequista} onChange={(e) => setCatequista(e.target.value)}>
          <option value="">Todos</option>
          {opcoesAtivas(catequistas, catequista).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>

      <div className="m-contagem">{isLoading ? 'A carregar…' : `${ordenados.length} aluno${ordenados.length !== 1 ? 's' : ''}`}</div>

      <ul className="m-lista">
        {ordenados.map((aluno) => (
          <li key={aluno.id}>
            <button type="button" className="m-aluno m-aluno--link" onClick={() => setAberto(aluno)}>
              <span className="avatar avatar--sm">{iniciais(aluno.nome_aluno)}</span>
              <span className="m-aluno-nome">
                {aluno.nome_aluno}
                <small>{join([aluno.ano_catecismo ? `${aluno.ano_catecismo}º ano` : null, nomeDe(catequistas, aluno.catequista_id)])}</small>
              </span>
              <span className="m-seta">›</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
