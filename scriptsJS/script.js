const CHAVE_ARMAZENAMENTO = 'meu_studio_agendamentos_v1';

// Grade padrão de horários do estúdio
const HORARIOS_DISPONIVEIS = [
  '09:00',
  '10:30',
  '12:00',
  '13:30',
  '15:00',
  '16:30',
  '18:00',
  '19:30'
];

// Funções utilitárias de data (declaradas antes do estado)
function formatarDataISO(dataObj) {
  const ano = dataObj.getFullYear();
  const mes = String(dataObj.getMonth() + 1).padStart(2, '0');
  const dia = String(dataObj.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function formatarDataBR(dataISO) {
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}/${ano}`;
}

// Data de hoje zerada para comparar apenas o dia
const hoje = new Date();
hoje.setHours(0, 0, 0, 0);

// Estado da aplicação
const estado = {
  mesAtual: hoje.getMonth(),
  anoAtual: hoje.getFullYear(),
  dataSelecionada: formatarDataISO(hoje),
  horarioSelecionado: null,
  servicoSelecionado: null
};

// Elementos do DOM
const botoesServico = document.querySelectorAll('.service-item');
const rotuloMesAno = document.getElementById('month-year-label');
const diasCalendarioEl = document.getElementById('calendar-days');
const btnMesAnterior = document.getElementById('prev-month');
const btnProximoMes = document.getElementById('next-month');
const textoDataSelecionada = document.getElementById('selected-date-text');
const gradeHorariosEl = document.getElementById('time-slots');
const textoResumo = document.getElementById('summary-text');
const formularioAgendamento = document.getElementById('booking-form');
const campoNomeCliente = document.getElementById('client-name');
const campoTelefoneCliente = document.getElementById('client-phone');
const feedbackFormulario = document.getElementById('form-feedback');
const listaAgendamentosEl = document.getElementById('appointments-list');
const btnLimparTudo = document.getElementById('clear-all-btn');

// Funções de persistência (localStorage)
function buscarAgendamentos() {
  try {
    const dadosSalvos = localStorage.getItem(CHAVE_ARMAZENAMENTO);
    return dadosSalvos ? JSON.parse(dadosSalvos) : [];
  } catch (erro) {
    console.error('Erro ao ler agendamentos:', erro);
    return [];
  }
}

function salvarAgendamentos(lista) {
  localStorage.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(lista));
}

// Seleção de serviço
botoesServico.forEach((botao) => {
  botao.addEventListener('click', () => {
    botoesServico.forEach((item) => item.classList.remove('active'));
    botao.classList.add('active');

    estado.servicoSelecionado = {
      nome: botao.dataset.service,
      preco: Number(botao.dataset.price),
      duracao: botao.dataset.duration
    };

    atualizarResumo();
  });
});

// Renderização do Calendário
function renderizarCalendario() {
  const primeiroDia = new Date(estado.anoAtual, estado.mesAtual, 1);
  const ultimoDia = new Date(estado.anoAtual, estado.mesAtual + 1, 0);
  const diaSemanaInicio = primeiroDia.getDay();
  const totalDias = ultimoDia.getDate();

  const nomeMes = primeiroDia.toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric'
  });
  rotuloMesAno.textContent = nomeMes;

  diasCalendarioEl.innerHTML = '';

  // Espaços vazios antes do dia 1
  for (let i = 0; i < diaSemanaInicio; i++) {
    const vazio = document.createElement('div');
    vazio.className = 'day-empty';
    diasCalendarioEl.appendChild(vazio);
  }

  const hojeISO = formatarDataISO(hoje);

  for (let dia = 1; dia <= totalDias; dia++) {
    const dataObj = new Date(estado.anoAtual, estado.mesAtual, dia);
    const iso = formatarDataISO(dataObj);
    const ehDomingo = dataObj.getDay() === 0; // Domingo fechado
    const ehPassado = dataObj < hoje;

    const botaoDia = document.createElement('button');
    botaoDia.type = 'button';
    botaoDia.className = 'day-btn';
    botaoDia.textContent = dia;

    if (iso === hojeISO) botaoDia.classList.add('today');
    if (iso === estado.dataSelecionada) botaoDia.classList.add('selected');

    if (ehPassado || ehDomingo) {
      botaoDia.disabled = true;
      botaoDia.title = ehDomingo ? 'Fechado aos domingos' : 'Data indisponível';
    } else {
      botaoDia.addEventListener('click', () => {
        estado.dataSelecionada = iso;
        estado.horarioSelecionado = null;
        renderizarCalendario();
        renderizarHorarios();
        atualizarResumo();
      });
    }

    diasCalendarioEl.appendChild(botaoDia);
  }
}

// Renderização dos Horários (bloqueando horários já reservados na data)
function renderizarHorarios() {
  textoDataSelecionada.textContent = formatarDataBR(estado.dataSelecionada);
  gradeHorariosEl.innerHTML = '';

  const dataEscolhidaObj = new Date(`${estado.dataSelecionada}T00:00:00`);
  if (dataEscolhidaObj.getDay() === 0) {
    gradeHorariosEl.innerHTML =
      '<p class="empty-state">Estúdio fechado aos domingos. Escolha outro dia.</p>';
    return;
  }

  const agendamentos = buscarAgendamentos();
  const horariosOcupados = agendamentos
    .filter((item) => item.data === estado.dataSelecionada)
    .map((item) => item.horario);

  HORARIOS_DISPONIVEIS.forEach((horario) => {
    const botaoHorario = document.createElement('button');
    botaoHorario.type = 'button';
    botaoHorario.className = 'slot-btn';
    botaoHorario.textContent = horario;

    const estaOcupado = horariosOcupados.includes(horario);
    if (estaOcupado) {
      botaoHorario.disabled = true;
      botaoHorario.title = 'Horário já reservado';
    } else {
      if (estado.horarioSelecionado === horario) {
        botaoHorario.classList.add('selected');
      }

      botaoHorario.addEventListener('click', () => {
        estado.horarioSelecionado = horario;
        renderizarHorarios();
        atualizarResumo();
      });
    }

    gradeHorariosEl.appendChild(botaoHorario);
  });
}

// Atualiza resumo antes de confirmar
function atualizarResumo() {
  if (!estado.servicoSelecionado && !estado.horarioSelecionado) {
    textoResumo.textContent = 'Selecione um serviço, data e horário.';
    return;
  }

  const parteServico = estado.servicoSelecionado
    ? `${estado.servicoSelecionado.nome} (R$ ${estado.servicoSelecionado.preco.toFixed(2).replace('.', ',')})`
    : 'Serviço pendente';

  const parteHorario = estado.horarioSelecionado
    ? `em ${formatarDataBR(estado.dataSelecionada)} às ${estado.horarioSelecionado}`
    : `em ${formatarDataBR(estado.dataSelecionada)} (horário pendente)`;

  textoResumo.textContent = `${parteServico} — ${parteHorario}`;
}

// Navegação entre meses
btnMesAnterior.addEventListener('click', () => {
  estado.mesAtual -= 1;
  if (estado.mesAtual < 0) {
    estado.mesAtual = 11;
    estado.anoAtual -= 1;
  }
  renderizarCalendario();
});

btnProximoMes.addEventListener('click', () => {
  estado.mesAtual += 1;
  if (estado.mesAtual > 11) {
    estado.mesAtual = 0;
    estado.anoAtual += 1;
  }
  renderizarCalendario();
});

// Envio do agendamento
formularioAgendamento.addEventListener('submit', (evento) => {
  evento.preventDefault();
  feedbackFormulario.className = 'feedback';
  feedbackFormulario.textContent = '';

  const nomeCliente = campoNomeCliente.value.trim();
  const telefoneCliente = campoTelefoneCliente.value.trim();

  if (!estado.servicoSelecionado) {
    feedbackFormulario.classList.add('error');
    feedbackFormulario.textContent = 'Por favor, selecione um serviço de cílios ou manicure.';
    return;
  }

  if (!estado.dataSelecionada || !estado.horarioSelecionado) {
    feedbackFormulario.classList.add('error');
    feedbackFormulario.textContent = 'Escolha uma data e um horário disponível.';
    return;
  }

  if (!nomeCliente || !telefoneCliente) {
    feedbackFormulario.classList.add('error');
    feedbackFormulario.textContent = 'Preencha seu nome e WhatsApp.';
    return;
  }

  const agendamentos = buscarAgendamentos();

  // Garante que não haja conflito duplo
  const existeConflito = agendamentos.some(
    (item) => item.data === estado.dataSelecionada && item.horario === estado.horarioSelecionado
  );

  if (existeConflito) {
    feedbackFormulario.classList.add('error');
    feedbackFormulario.textContent = 'Este horário acabou de ser ocupado. Escolha outro.';
    renderizarHorarios();
    return;
  }

  const novoAgendamento = {
    id: Date.now().toString(),
    nomeCliente,
    telefoneCliente,
    servico: estado.servicoSelecionado.nome,
    preco: estado.servicoSelecionado.preco,
    duracao: estado.servicoSelecionado.duracao,
    data: estado.dataSelecionada,
    horario: estado.horarioSelecionado
  };

  agendamentos.push(novoAgendamento);
  salvarAgendamentos(agendamentos);

  // Limpa seleção de horário e campos
  estado.horarioSelecionado = null;
  formularioAgendamento.reset();

  feedbackFormulario.classList.add('success');
  feedbackFormulario.textContent = `Agendamento confirmado para ${novoAgendamento.nomeCliente} em ${formatarDataBR(novoAgendamento.data)} às ${novoAgendamento.horario}!`;

  renderizarHorarios();
  renderizarAgendamentos();
  atualizarResumo();
});

// Renderiza lista de agendamentos salvos
function renderizarAgendamentos() {
  const agendamentos = buscarAgendamentos().sort((a, b) =>
    `${a.data} ${a.horario}`.localeCompare(`${b.data} ${b.horario}`)
  );

  if (agendamentos.length === 0) {
    listaAgendamentosEl.innerHTML =
      '<p class="empty-state">Nenhum agendamento registrado ainda.</p>';
    return;
  }

  listaAgendamentosEl.innerHTML = '';

  agendamentos.forEach((item) => {
    const cartao = document.createElement('div');
    cartao.className = 'appointment-card';
    cartao.innerHTML = `
      <div>
        <h4>${item.servico}</h4>
        <p class="appointment-meta"><strong>Cliente:</strong> ${item.nomeCliente}</p>
        <p class="appointment-meta"><strong>WhatsApp:</strong> ${item.telefoneCliente}</p>
        <p class="appointment-meta"><strong>Data:</strong> ${formatarDataBR(item.data)} às ${item.horario}</p>
      </div>
      <div class="appointment-footer">
        <strong>R$ ${item.preco.toFixed(2).replace('.', ',')}</strong>
        <button type="button" class="btn-cancel" data-id="${item.id}">Cancelar</button>
      </div>
    `;

    cartao.querySelector('.btn-cancel').addEventListener('click', () => {
      cancelarAgendamento(item.id);
    });

    listaAgendamentosEl.appendChild(cartao);
  });
}

function cancelarAgendamento(id) {
  const atualizados = buscarAgendamentos().filter((item) => item.id !== id);
  salvarAgendamentos(atualizados);
  renderizarHorarios();
  renderizarAgendamentos();
}

btnLimparTudo.addEventListener('click', () => {
  localStorage.removeItem(CHAVE_ARMAZENAMENTO);
  estado.horarioSelecionado = null;
  renderizarHorarios();
  renderizarAgendamentos();
  atualizarResumo();
});

// Inicialização
renderizarCalendario();
renderizarHorarios();
renderizarAgendamentos();
atualizarResumo();