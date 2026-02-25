# Vissmed - Especificação de Planos

## Resumo do Sistema

O Vissmed é uma plataforma completa de gestão para clínicas médicas, com funcionalidades que abrangem agendamento, prontuário eletrônico, financeiro, telemedicina, inteligência artificial, comunicação automatizada via WhatsApp e integrações externas via API REST.

---

## Inventário Completo de Funcionalidades

### 1. Agenda e Agendamento
- Agenda inteligente com visão multi-profissional
- Tipos de consulta: consulta, retorno, exame, procedimento, emergência
- Modalidades: presencial e telemedicina
- Bloqueios e intervalos na agenda dos médicos
- Agendamento rápido (QuickAppointment)
- Drag & drop para reagendar
- Status: agendado, check-in, em atendimento, concluído, cancelado, não compareceu

### 2. Gestão de Pacientes
- Cadastro completo (dados pessoais, endereço, documentos)
- Histórico médico (alergias, condições crônicas, medicamentos, tipo sanguíneo)
- Contato de emergência
- Tags e status (ativo, inativo, bloqueado, VIP, atenção)
- Histórico de consultas e prontuários
- Anotações por paciente (geral, clínica, administrativa)
- Busca avançada por nome, telefone, CPF

### 3. Prontuário Eletrônico (EMR)
- Prontuário geral com sinais vitais (PA, FC, temperatura, peso, altura, SpO2)
- Prontuário especializado de Psicologia (dinâmica familiar, estado emocional, avaliação cognitiva)
- Prescrições médicas
- Pedidos de exames
- Atestados e declarações
- Assinatura digital (paciente e médico)
- Upload de documentos e imagens

### 4. Fila de Espera (Waitlist)
- Cadastro de pacientes interessados por médico/especialidade
- Notificação automática via WhatsApp quando vaga abre
- Página de confirmação/cancelamento pública
- Controle de status (aguardando, contactado, agendado, cancelado)
- Retry automático (até 3 tentativas)

### 5. Telemedicina
- Videochamada integrada com sala única por consulta
- Compartilhamento de tela
- Chat em tempo real
- Geração automática de roomId
- Pagamento online obrigatório (via Stripe)

### 6. Inteligência Artificial
- **Transcrição de consultas**: Gravação de áudio + transcrição com diarização (Gemini 2.5 Flash)
- **Análise clínica**: Resumo, queixa principal, sintomas, diagnóstico, tratamento, prescrições e exames sugeridos
- **Análise de progresso psicológico**: Scores (0-100) por área, avaliação de risco, evolução entre sessões
- **Validação de medicamentos**: Correção ortográfica e normalização de nomes
- **Geração de imagens**: Criação de imagens via prompt (Gemini 2.5 Flash Image)
- **Text-to-Speech**: Narração de análises clínicas (GPT Audio)
- **Chat por voz**: Assistente com reconhecimento de fala e resposta em áudio

### 7. WhatsApp Automatizado
- **4 tipos de mensagem**:
  1. Fila de Espera: notificação automática quando vaga abre
  2. Novo Agendamento: confirmação imediata ao agendar
  3. Confirmação de Consulta: X dias antes (configurável)
  4. Lembrete: múltiplos horários antes da consulta (48h, 24h, 2h)
- Templates configuráveis com variáveis dinâmicas
- Botões interativos (confirmar, cancelar, reagendar)
- Histórico completo de mensagens enviadas
- Sistema de créditos por mensagem

### 8. Financeiro
- Dashboard financeiro com receita por médico, convênio e método
- Controle de caixa diário
- Métodos: dinheiro, PIX, crédito, débito, PIX online, crédito online, Apple Pay, Google Pay
- Convênios com percentual de desconto
- Sistema de créditos do paciente (cancelamento gera crédito reutilizável)
- Reembolsos (total, parcial, parcelado)
- Repasses de pagamentos online (Master → Clínica)
- Taxas configuráveis por método de pagamento
- Integração Stripe (Checkout, PIX, cartão, Apple/Google Pay)

### 9. Agendamento Online Público
- Página pública por clínica (/agendar/:slug)
- Fluxo: tipo → especialidade → médico → data/hora → dados do paciente
- Verificação de disponibilidade em tempo real
- Criação automática de cadastro do paciente
- Compartilhamento via link

### 10. Painel TV (Sala de Espera)
- Display em tempo real da fila de atendimento
- Nomes mascarados para privacidade
- Chamada visual e sonora
- Cores, mensagens e logotipo customizáveis
- Auto-refresh configurável

### 11. Gestão de Equipe
- Cadastro de profissionais com especialidades, CRM, foto
- Escalas de trabalho (dias, horários, presets)
- Preço de consulta por profissional
- Comissão da clínica (percentual)
- Login próprio para médicos (acesso restrito)
- Papéis: admin, médico, recepção, gerente

### 12. API REST v1
- Autenticação via API Key (X-API-Key)
- Endpoints: pacientes, agendamentos, equipe, convênios, disponibilidade, fila, dashboard, prontuários, medicamentos
- Documentação visual interativa (/api/v1/docs)
- Normalização automática de dados (datas, gênero, telefone)

### 13. Dashboard Master (Plataforma)
- Gestão de múltiplas clínicas
- Receita total e por clínica
- Impersonação de clínica (suporte)
- Controle de planos e créditos
- Repasses de pagamentos online

---

## Especificação dos Planos

### Plano Básico

**Público-alvo**: Consultórios e clínicas pequenas (1-3 profissionais)

| Item | Limite |
|------|--------|
| Profissionais cadastrados | Até 3 |
| Usuários administrativos | Até 2 |
| Pacientes cadastrados | Ilimitado |
| Agendamentos por mês | Ilimitado |
| Prontuário eletrônico | Geral (sem Psicologia) |
| Créditos IA (transcrição/análise) | 50/mês |
| Créditos WhatsApp | 100/mês |
| Fila de espera | Sim |
| Telemedicina | Nao |
| Pagamentos online (Stripe) | Nao |
| Agendamento online público | Sim (1 link) |
| Painel TV (sala de espera) | Sim |
| Convênios | Até 5 |
| API REST v1 | Nao |
| Análise psicológica IA | Nao |
| Chat por voz IA | Nao |
| Suporte | E-mail (48h úteis) |

**Preço**:
| Período | Valor | Economia |
|---------|-------|----------|
| Mensal | R$ 197,00/mês | - |
| Anual | R$ 167,00/mês (R$ 2.004,00/ano) | 15% de desconto |

---

### Plano Premium

**Público-alvo**: Clínicas médias (4-10 profissionais) com necessidade de automação

| Item | Limite |
|------|--------|
| Profissionais cadastrados | Até 10 |
| Usuários administrativos | Até 5 |
| Pacientes cadastrados | Ilimitado |
| Agendamentos por mês | Ilimitado |
| Prontuário eletrônico | Geral + Psicologia |
| Créditos IA (transcrição/análise) | 500/mês |
| Créditos WhatsApp | 500/mês |
| Fila de espera | Sim |
| Telemedicina | Sim |
| Pagamentos online (Stripe) | Sim (PIX, Cartão, Apple/Google Pay) |
| Agendamento online público | Sim |
| Painel TV (sala de espera) | Sim |
| Convênios | Até 20 |
| API REST v1 | Sim (até 2 API Keys) |
| Análise psicológica IA | Sim |
| Chat por voz IA | Sim |
| Geração de imagens IA | Sim |
| Confirmação automática | Sim |
| Lembretes automáticos | Sim (múltiplos horários) |
| Relatórios financeiros | Completo |
| Assinatura digital | Sim |
| Suporte | WhatsApp + E-mail (24h úteis) |

**Preço**:
| Período | Valor | Economia |
|---------|-------|----------|
| Mensal | R$ 397,00/mês | - |
| Anual | R$ 327,00/mês (R$ 3.924,00/ano) | 18% de desconto |

---

### Plano Enterprise

**Público-alvo**: Clínicas grandes e redes com múltiplas unidades (10+ profissionais)

| Item | Limite |
|------|--------|
| Profissionais cadastrados | Ilimitado |
| Usuários administrativos | Ilimitado |
| Pacientes cadastrados | Ilimitado |
| Agendamentos por mês | Ilimitado |
| Prontuário eletrônico | Geral + Psicologia + Templates customizados |
| Créditos IA (transcrição/análise) | 2.000/mês |
| Créditos WhatsApp | 2.000/mês |
| Fila de espera | Sim |
| Telemedicina | Sim |
| Pagamentos online (Stripe) | Sim (todas as modalidades) |
| Agendamento online público | Sim |
| Painel TV (sala de espera) | Sim (múltiplos painéis) |
| Convênios | Ilimitado |
| API REST v1 | Sim (API Keys ilimitadas) |
| Análise psicológica IA | Sim |
| Chat por voz IA | Sim |
| Geração de imagens IA | Sim |
| Text-to-Speech (narração) | Sim |
| Confirmação automática | Sim |
| Lembretes automáticos | Sim (personalização total) |
| Relatórios financeiros | Completo + Exportação |
| Assinatura digital | Sim |
| Repasses automatizados | Sim |
| Dashboard multi-unidade | Sim |
| Suporte | Prioritário (WhatsApp dedicado, SLA 4h) |
| Onboarding | Incluso (treinamento da equipe) |
| Customizações | Sob consulta |

**Preço**:
| Período | Valor | Economia |
|---------|-------|----------|
| Mensal | R$ 697,00/mês | - |
| Anual | R$ 547,00/mês (R$ 6.564,00/ano) | 22% de desconto |

---

## Quadro Comparativo Resumido

| Funcionalidade | Básico | Premium | Enterprise |
|---------------|--------|---------|------------|
| **Preço mensal** | R$ 197 | R$ 397 | R$ 697 |
| **Preço anual (mês)** | R$ 167 | R$ 327 | R$ 547 |
| **Profissionais** | 3 | 10 | Ilimitado |
| **Usuários admin** | 2 | 5 | Ilimitado |
| **Créditos IA** | 50 | 500 | 2.000 |
| **Créditos WhatsApp** | 100 | 500 | 2.000 |
| **Prontuário** | Geral | Geral + Psicologia | Completo |
| **Telemedicina** | - | Sim | Sim |
| **Pagamento online** | - | Sim | Sim |
| **API REST** | - | Sim (2 keys) | Sim (ilimitado) |
| **IA Psicologia** | - | Sim | Sim |
| **Chat voz IA** | - | Sim | Sim |
| **Convênios** | 5 | 20 | Ilimitado |
| **Suporte** | E-mail 48h | WhatsApp 24h | Dedicado 4h |
| **Onboarding** | - | - | Incluso |

---

## Adicionais (Compra Avulsa)

| Item | Valor |
|------|-------|
| Pacote extra 100 créditos IA | R$ 49,90 |
| Pacote extra 200 créditos WhatsApp | R$ 39,90 |
| Profissional adicional (Básico) | R$ 39,90/mês por profissional |
| Profissional adicional (Premium) | R$ 29,90/mês por profissional |
| Treinamento remoto (1h) | R$ 197,00/sessão |
| Customização de template WhatsApp | R$ 97,00/template |

---

## Notas Técnicas

### Sistema de Créditos IA
Cada crédito de IA equivale a uma operação:
- 1 transcrição de consulta = 1 crédito
- 1 análise clínica (resumo + diagnóstico) = 1 crédito
- 1 análise de progresso psicológico = 2 créditos
- 1 validação de medicamento = 0 créditos (gratuito em todos os planos)
- 1 geração de imagem = 1 crédito
- 1 narração TTS = 1 crédito

### Sistema de Créditos WhatsApp
Cada crédito de WhatsApp equivale a 1 mensagem enviada:
- Notificação de fila de espera = 1 crédito
- Confirmação de novo agendamento = 1 crédito
- Confirmação pré-consulta = 1 crédito
- Lembrete de consulta = 1 crédito

### Reset de Créditos
- Créditos são resetados mensalmente no dia configurado pela clínica (padrão: dia 1)
- Créditos não acumulam entre meses
- Créditos extras comprados avulso são adicionados ao saldo atual e não resetam

### Taxas de Pagamento Online
- As taxas do gateway (Stripe) são repassadas separadamente e não estão inclusas no valor do plano
- Taxas configuráveis por método: PIX, crédito, débito, Apple Pay, Google Pay
- Repasses processados mensalmente pelo Master com relatório detalhado

---

*Documento gerado em Fevereiro/2026 - Vissmed Platform*
