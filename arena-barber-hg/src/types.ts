export interface Barbeiro {
  id: string
  nome: string
  ativo: boolean
}

export interface Servico {
  id: string
  nome: string
  descricao: string | null
  /** null = preço ainda não definido ("Consulte os valores") */
  preco: number | null
  duracao_minutos: number
  ativo: boolean
}

export type StatusAgendamento = 'confirmado' | 'cancelado' | 'concluido'

export interface Agendamento {
  id: string
  nome_cliente: string
  telefone: string
  barbeiro_id: string
  servico_id: string
  data: string
  horario_inicio: string
  horario_fim: string
  status: StatusAgendamento
  criado_em: string
  barbeiros?: { nome: string } | null
  servicos?: { nome: string } | null
}

export interface Disponibilidade {
  id: string
  barbeiro_id: string
  data: string
  horario_inicio: string
  horario_fim: string
  disponivel: boolean
}
