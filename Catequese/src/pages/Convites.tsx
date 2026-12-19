import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAlunos, fetchCatequistas } from '../lib/api';
import { useAnoAtivo } from '../lib/anoAtivo';
import { anoCatecismoOptions, opcoesAtivas } from '../lib/format';
import { abrirLink, formatarNumero, linkWhatsApp, numeroWhatsApp } from '../lib/whatsapp';
import ChipSelect from '../components/ChipSelect';

const MENSAGEM_PADRAO =
  'Olá! Sou da catequese. Este é o link para entrar no grupo de WhatsApp dos encarregados de educação: {link}';

// O link, a mensagem e quem já recebeu ficam guardados neste aparelho (não na base de dados).
const ler = (chave: string, padrao: string) => {
  try {
    return localStorage.getItem(chave) ?? padrao;
  } catch {
    return padrao;
  }
};
const guardar = (chave: string, valor: string) => {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // sem armazenamento: só não fica memorizado
  }
};

interface Contacto {
  numero: string;
  encarregado: string;
  alunos: string[];
}

/**
 * Convites para um grupo de WhatsApp: o WhatsApp não deixa criar grupos nem adicionar
 * pessoas automaticamente, por isso a app prepara uma mensagem com o link do grupo para
 * cada encarregado, e basta carregar em "Enviar" e depois enviar no WhatsApp.
 */
export default function Convites() {
  const { anoAtivo } = useAnoAtivo();
  const [catequista, setCatequista] = useState('');
  const [anoCatecismo, setAnoCatecismo] = useState('');
  const [linkGrupo, setLinkGrupo] = useState(() => ler('convite-link', ''));
  const [mensagem, setMensagem] = useState(() => ler('convite-mensagem', MENSAGEM_PADRAO));
  const [enviadosPorLink, setEnviadosPorLink] = useState<Record<string, string[]>>(() => {
    try {
      return JSON.parse(ler('convite-enviados', '{}'));
    } catch {
      return {};
    }
  });

  const { data: catequistas = [] } = useQuery({ queryKey: ['catequistas'], queryFn: fetchCatequistas });
  const { data: alunos = [], isLoading } = useQuery({
    queryKey: ['alunos', 'convites', { anoAtivo, catequista, anoCatecismo }],
    queryFn: () => fetchAlunos({
      ano_matricula: anoAtivo,
      catequista_id: catequista || undefined,
      ano_catecismo: anoCatecismo ? Number(anoCatecismo) : undefined
    }),
    enabled: anoAtivo !== undefined
  });

  // Um convite por número: irmãos com o mesmo encarregado recebem só um.
  const { contactos, semNumero } = useMemo(() => {
    const porNumero = new Map<string, Contacto>();
    const invalidos: { aluno: string; telemovel: string | null; erro: string }[] = [];
    for (const aluno of [...alunos].sort((a, b) => a.nome_aluno.localeCompare(b.nome_aluno, 'pt'))) {
      const resultado = numeroWhatsApp(aluno.telemovel);
      if ('erro' in resultado) {
        invalidos.push({ aluno: aluno.nome_aluno, telemovel: aluno.telemovel, erro: resultado.erro });
        continue;
      }
      const existente = porNumero.get(resultado.numero);
      if (existente) {
        existente.alunos.push(aluno.nome_aluno);
        if (!existente.encarregado && aluno.encarregado_nome) existente.encarregado = aluno.encarregado_nome;
      } else {
        porNumero.set(resultado.numero, {
          numero: resultado.numero,
          encarregado: aluno.encarregado_nome ?? '',
          alunos: [aluno.nome_aluno]
        });
      }
    }
    return { contactos: [...porNumero.values()], semNumero: invalidos };
  }, [alunos]);

  const link = linkGrupo.trim();
  const enviados = new Set(enviadosPorLink[link] ?? []);
  const totalEnviados = contactos.filter((c) => enviados.has(c.numero)).length;

  const textoFinal = () => {
    const texto = mensagem.trim() || MENSAGEM_PADRAO;
    return texto.includes('{link}') ? texto.split('{link}').join(link) : `${texto}\n${link}`;
  };

  const marcarEnviado = (numero: string, enviado: boolean) => {
    const atual = new Set(enviadosPorLink[link] ?? []);
    if (enviado) atual.add(numero);
    else atual.delete(numero);
    const novo = { ...enviadosPorLink, [link]: [...atual] };
    setEnviadosPorLink(novo);
    guardar('convite-enviados', JSON.stringify(novo));
  };

  const enviar = async (contacto: Contacto) => {
    await abrirLink(linkWhatsApp(contacto.numero, textoFinal()));
    marcarEnviado(contacto.numero, true);
  };

  const recomecar = () => {
    const novo = { ...enviadosPorLink };
    delete novo[link];
    setEnviadosPorLink(novo);
    guardar('convite-enviados', JSON.stringify(novo));
  };

  const linkValido = /^https:\/\/chat\.whatsapp\.com\/\S+$/.test(link);

  return (
    <div className="page convites">
      <header className="page-header">
        <div>
          <h1>Convites WhatsApp</h1>
          <p className="page-subtitle">
            Cria o grupo no WhatsApp, copia o link de convite (Info do grupo → Convidar por link) e cola-o aqui.
            Depois é carregar em "Enviar" em cada encarregado.
          </p>
        </div>
      </header>

      <section className="card convites-config">
        <label className="field">
          <span>Link do grupo</span>
          <input
            value={linkGrupo}
            onChange={(e) => {
              setLinkGrupo(e.target.value);
              guardar('convite-link', e.target.value);
            }}
            placeholder="https://chat.whatsapp.com/…"
            inputMode="url"
          />
        </label>
        {link && !linkValido && (
          <p className="modal-hint">Os links de convite do WhatsApp começam por https://chat.whatsapp.com/</p>
        )}
        <label className="field">
          <span>Mensagem ({'{link}'} é trocado pelo link do grupo)</span>
          <textarea
            rows={3}
            value={mensagem}
            onChange={(e) => {
              setMensagem(e.target.value);
              guardar('convite-mensagem', e.target.value);
            }}
          />
        </label>
        <div className="chips chips--lg">
          <ChipSelect label="Catequista" value={catequista} onChange={setCatequista} options={opcoesAtivas(catequistas, catequista)} />
          <ChipSelect label="Catecismo" value={anoCatecismo} onChange={setAnoCatecismo} options={anoCatecismoOptions} />
        </div>
      </section>

      <section className="card card--flush">
        <div className="card-toolbar">
          <span className="defn-card-title">
            {isLoading
              ? 'A carregar…'
              : `${contactos.length} encarregado${contactos.length !== 1 ? 's' : ''} · ${totalEnviados} enviado${totalEnviados !== 1 ? 's' : ''}`}
          </span>
          {totalEnviados > 0 && (
            <button type="button" className="chip-clear" onClick={recomecar}>
              Recomeçar
            </button>
          )}
        </div>

        {!isLoading && contactos.length === 0 ? (
          <div className="table-state"><span>Nenhum encarregado com telemóvel nestes filtros.</span></div>
        ) : (
          <ul className="convites-lista">
            {contactos.map((c) => {
              const jaEnviado = enviados.has(c.numero);
              return (
                <li key={c.numero} className={`convite${jaEnviado ? ' convite--enviado' : ''}`}>
                  <div className="convite-info">
                    <div className="convite-nome">{c.encarregado || `Encarregado de ${c.alunos[0]}`}</div>
                    <div className="cell-sub">{formatarNumero(c.numero)} · {c.alunos.join(', ')}</div>
                  </div>
                  {jaEnviado ? (
                    <button
                      type="button"
                      className="tag tag--success convite-estado"
                      onClick={() => marcarEnviado(c.numero, false)}
                      title="Carregar para desmarcar"
                    >
                      Enviado ✓
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button button--sm"
                      onClick={() => enviar(c)}
                      disabled={!linkValido}
                      title={linkValido ? 'Abre o WhatsApp com a mensagem escrita' : 'Cola primeiro o link do grupo'}
                    >
                      Enviar
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {semNumero.length > 0 && (
        <section className="card card--flush">
          <div className="card-toolbar">
            <span className="defn-card-title">Sem número válido ({semNumero.length}) — corrigir a ficha em Matrículas</span>
          </div>
          <ul className="convites-lista">
            {semNumero.map((s, i) => (
              <li key={`${s.aluno}-${i}`} className="convite">
                <div className="convite-info">
                  <div className="convite-nome">{s.aluno}</div>
                  <div className="cell-sub">{s.telemovel ? `${s.telemovel} — ` : ''}{s.erro}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
