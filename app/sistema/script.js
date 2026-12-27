// Contagem regressiva e histórico de focos.
const el = (id) => document.getElementById(id);

const LIMITE_HISTORICO = 20;
const PREFIXO_HISTORICO = 'clicktime_focus_history_';
const LIMITE_TEXTO = { user: '2 horas', guest: '45 minutos' };

let alvo = null; // timestamp do fim
let duracaoSegundos = 0;
let nomeEvento = '';
let intervalo = null;

// ----- Histórico -----

function chaveHistorico() {
    return PREFIXO_HISTORICO + (sessao.usuario()?.email ?? 'guest');
}

function lerHistorico() {
    try {
        const lista = JSON.parse(localStorage.getItem(chaveHistorico()));
        return Array.isArray(lista) ? lista.filter((item) => Number.isFinite(item?.durationSeconds)) : [];
    } catch {
        return [];
    }
}

function formatarDuracao(total) {
    const horas = Math.floor(total / 3600);
    const minutos = Math.floor(total / 60) % 60;
    return `${horas ? `${horas}h ` : ''}${minutos}m ${total % 60}s`;
}

function linha(texto, classe) {
    const div = document.createElement('div');
    div.className = classe;
    div.textContent = texto;
    return div;
}

function mostrarHistorico() {
    const historico = lerHistorico();
    if (!historico.length) {
        el('focusHistoryList').replaceChildren(linha('Sem sessões concluídas ainda.', 'focus-history-empty'));
        return;
    }
    el('focusHistoryList').replaceChildren(...historico.map((item) => {
        const bloco = linha('', 'focus-history-item');
        if (item.label) bloco.append(linha(`📌 ${item.label}`, 'focus-history-label'));
        bloco.append(
            linha(`⏱️ ${formatarDuracao(item.durationSeconds)}`, 'focus-history-time'),
            linha(new Date(item.finishedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }), 'focus-history-date'),
        );
        return bloco;
    }));
}

function registrarFoco() {
    const novo = { durationSeconds: duracaoSegundos, finishedAt: new Date().toISOString(), label: nomeEvento || null };
    localStorage.setItem(chaveHistorico(), JSON.stringify([novo, ...lerHistorico()].slice(0, LIMITE_HISTORICO)));
    mostrarHistorico();
}

el('clearFocusHistoryBtn').addEventListener('click', () => {
    localStorage.removeItem(chaveHistorico());
    mostrarHistorico();
});

el('clearAllFocusHistoriesBtn').addEventListener('click', async () => {
    const { isConfirmed } = await Dialogo.abrir({
        title: 'Limpar todos os históricos?',
        text: 'Esta ação remove o histórico de foco de todos os perfis.',
        icon: 'warning',
        confirmar: 'Sim, limpar',
        cancelar: 'Cancelar',
    });
    if (!isConfirmed) return;
    Object.keys(localStorage)
        .filter((chave) => chave.startsWith(PREFIXO_HISTORICO))
        .forEach((chave) => localStorage.removeItem(chave));
    mostrarHistorico();
});

// ----- Timer -----

// Avisa o painel de sessão que o timer começou ou parou.
function marcarTimer(ativo) {
    sessao.marcarTimer(ativo);
    window.dispatchEvent(new CustomEvent('clicktime:sessao'));
}

function mostrarTempo(ms) {
    const [horas, minutos, segundos] = RegrasSessao.formatarHoras(ms).split(':');
    el('hours').textContent = horas;
    el('minutes').textContent = minutos;
    el('seconds').textContent = segundos;
    if (!duracaoSegundos) return;
    const porcento = Math.min(100, Math.max(0, ms / (duracaoSegundos * 10)));
    el('progressBarFill').style.width = `${porcento.toFixed(1)}%`;
    el('progressText').textContent = `${Math.floor(porcento)}% restante`;
}

function pararIntervalo() {
    clearInterval(intervalo);
    intervalo = null;
}

function atualizar() {
    const restante = alvo - Date.now();
    mostrarTempo(restante);
    if (restante <= 0) concluir();
}

function concluir() {
    pararIntervalo();
    marcarTimer(false);
    registrarFoco();

    const texto = nomeEvento ? `"${nomeEvento}" chegou ao fim!` : 'O tempo acabou!';
    el('audio').play().catch(() => {}); // o navegador pode bloquear o som
    try {
        if (window.Notification?.permission === 'granted') {
            new Notification('ClickTime V3.1 ⏰', { body: texto, icon: './images/relogio_transparente.ico' });
        }
    } catch {
        // Alguns celulares não permitem notificações criadas pela página.
    }
    Dialogo.abrir({ title: 'Tempo esgotado!', text: texto, icon: 'success' });
}

el('startCountdown').addEventListener('click', () => {
    const avisar = (title, text) => Dialogo.abrir({ title, text, icon: 'warning' });
    const data = el('targetDate').value;
    const hora = el('targetTime').value;
    if (!data || !hora) {
        avisar('Defina data e hora', 'Escolha data e hora antes de iniciar o timer.');
        return;
    }

    const novoAlvo = new Date(`${data}T${hora}`).getTime();
    const segundos = Math.floor((novoAlvo - Date.now()) / 1000);
    if (!(segundos > 0)) {
        avisar('Horário inválido', 'Escolha um horário futuro para iniciar a contagem.');
        return;
    }

    const perfil = sessao.perfil();
    if (!RegrasSessao.timerPermitido(perfil, segundos)) {
        avisar('Limite de timer atingido', `Seu perfil permite no máximo ${LIMITE_TEXTO[perfil] ?? 'timers com login'} por sessão.`);
        return;
    }

    alvo = novoAlvo;
    duracaoSegundos = segundos;
    nomeEvento = el('timerLabel').value.trim();
    if (window.Notification?.permission === 'default') Notification.requestPermission();

    el('progressWrap').hidden = false;
    marcarTimer(true);
    pararIntervalo();
    intervalo = setInterval(atualizar, 1000);
    atualizar();
});

function parar() {
    pararIntervalo();
    marcarTimer(false);
    el('progressWrap').hidden = true;
}

el('stopCountdown').addEventListener('click', parar);

el('resetCountdown').addEventListener('click', () => {
    parar();
    duracaoSegundos = 0;
    ['targetDate', 'targetTime', 'timerLabel'].forEach((id) => { el(id).value = ''; });
    mostrarTempo(0);
});

// ----- Início (nenhum timer sobrevive a um recarregamento) -----

sessao.marcarTimer(false);
el('timerPolicyInfo').textContent = {
    admin: 'Admin: sem limite de duração por timer.',
    user: 'Usuário: timer de até 2 horas.',
    guest: 'Convidado: timer de até 45 minutos.',
}[sessao.perfil()];
mostrarHistorico();
