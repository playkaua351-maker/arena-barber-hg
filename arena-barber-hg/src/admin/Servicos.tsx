import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { duracaoTexto, precoTexto } from '../lib/format'
import type { Servico } from '../types'

interface Form {
  id?: string
  nome: string
  descricao: string
  preco: string
  duracao: string
  ativo: boolean
}
const vazio: Form = { nome: '', descricao: '', preco: '', duracao: '30', ativo: true }

export default function Servicos() {
  const [lista, setLista] = useState<Servico[]>([])
  const [form, setForm] = useState<Form>(vazio)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('servicos').select('*').order('nome')
    if (error) setErro('Não foi possível carregar os serviços.')
    setLista((data as Servico[]) ?? [])
    setCarregando(false)
  }, [])
  useEffect(() => {
    void carregar()
  }, [carregar])

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    const precoTxt = form.preco.trim()
    // Vazio = preço ainda não definido (o site mostra "Consulte os valores")
    const preco = precoTxt === '' ? null : Number(precoTxt.replace(',', '.'))
    const duracao = parseInt(form.duracao, 10)
    if (!form.nome.trim()) return setErro('Informe o nome do serviço.')
    if (preco !== null && (!Number.isFinite(preco) || preco < 0)) return setErro('Preço inválido.')
    if (!Number.isFinite(duracao) || duracao < 5 || duracao > 480) return setErro('Duração deve ficar entre 5 e 480 minutos.')
    setSalvando(true)
    const payload = {
      nome: form.nome.trim(),
      descricao: form.descricao.trim() || null,
      preco,
      duracao_minutos: duracao,
      ativo: form.ativo,
    }
    const { error } = form.id
      ? await supabase.from('servicos').update(payload).eq('id', form.id)
      : await supabase.from('servicos').insert(payload)
    setSalvando(false)
    if (error) return setErro('Não foi possível salvar o serviço.')
    setForm(vazio)
    void carregar()
  }

  const alternar = async (s: Servico) => {
    const { error } = await supabase.from('servicos').update({ ativo: !s.ativo }).eq('id', s.id)
    if (error) setErro('Não foi possível alterar o serviço.')
    else void carregar()
  }

  const editar = (s: Servico) => {
    setForm({
      id: s.id,
      nome: s.nome,
      descricao: s.descricao ?? '',
      preco: s.preco == null ? '' : String(s.preco).replace('.', ','),
      duracao: String(s.duracao_minutos),
      ativo: s.ativo,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-8">
      <h1 className="font-title text-4xl">Serviços</h1>

      <form onSubmit={salvar} className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-title text-2xl sm:col-span-2">{form.id ? 'Editar serviço' : 'Novo serviço'}</h2>
        <div>
          <label className="label">Nome</label>
          <input className="input" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
        </div>
        <div>
          <label className="label">Preço (R$) — deixe vazio para “Consulte os valores”</label>
          <input className="input" inputMode="decimal" value={form.preco} onChange={(e) => setForm({ ...form, preco: e.target.value })} placeholder="Sem preço definido" />
        </div>
        <div>
          <label className="label">Duração (minutos)</label>
          <input className="input" type="number" min={5} max={480} step={5} value={form.duracao} onChange={(e) => setForm({ ...form, duracao: e.target.value })} required />
        </div>
        <div>
          <label className="label">Descrição (opcional)</label>
          <input className="input" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-white/70">
          <input type="checkbox" className="h-4 w-4 accent-[#39FF14]" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
          Ativo (aparece no site)
        </label>
        <div className="flex gap-3 sm:justify-end">
          {form.id && (
            <button type="button" className="btn btn-dark btn-sm" onClick={() => setForm(vazio)}>
              Cancelar edição
            </button>
          )}
          <button className="btn btn-neon btn-sm" disabled={salvando}>
            {salvando ? 'Salvando…' : form.id ? 'Salvar alterações' : 'Adicionar serviço'}
          </button>
        </div>
        {erro && <p role="alert" className="text-sm text-red-400 sm:col-span-2">{erro}</p>}
      </form>

      {carregando ? (
        <p className="animate-pulse text-white/40">Carregando…</p>
      ) : lista.length === 0 ? (
        <p className="card p-6 text-white/50">Nenhum serviço cadastrado. Adicione o primeiro acima — o site só oferece agendamento quando há serviços ativos.</p>
      ) : (
        <div className="grid gap-3">
          {lista.map((s) => (
            <div key={s.id} className={`card flex flex-wrap items-center justify-between gap-4 p-4 ${s.ativo ? '' : 'opacity-60'}`}>
              <div>
                <p className="font-display text-2xl font-bold uppercase italic">{s.nome}</p>
                <p className="text-sm text-white/50">
                  {precoTexto(s.preco)} · {duracaoTexto(s.duracao_minutos)}
                  {s.descricao ? ` · ${s.descricao}` : ''}
                </p>
              </div>
              <div className="flex gap-2">
                <button className="btn btn-dark btn-sm" onClick={() => editar(s)}>
                  Editar
                </button>
                <button className={`btn btn-sm ${s.ativo ? 'btn-danger' : 'btn-neon'}`} onClick={() => alternar(s)}>
                  {s.ativo ? 'Desativar' : 'Ativar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
