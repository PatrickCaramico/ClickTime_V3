// Perfil, sessão, personalização e ferramentas de administrador.
const painel = el('customizePanel');
const abrirPainelBtn = el('openCustomizeBtn');

// ----- Perfil -----

const perfilAtual = sessao.perfil();
const nomeAtual = sessao.usuario()?.displayName ?? 'Visitante';

el('profileBadge').classList.add(`is-${perfilAtual}`);
el('profileBadge').textContent = {
    admin: `👑 ${nomeAtual} | Perfil Admin`,
    user: `👤 ${nomeAtual} | Perfil Usuário`,
    guest: '🚀 Visitante | Perfil Convidado',
}[perfilAtual];
document.querySelectorAll('[data-admin-only]').forEach((item) => { item.hidden = perfilAtual !== 'admin'; });

function sair() {
    sessao.encerrar();
    window.location.href = '../html/login.html';
}

el('btnVoltar').addEventListener('click', sair);
el('logoutBtn').addEventListener('click', async () => {
    await Dialogo.abrir({ title: 'Até logo! 👋', text: 'Você saiu da sua conta.', icon: 'info', timer: 1500 });
    sair();
});

// ----- Frases -----

function trocarFrase() {
    el('motivationalPhrase').textContent = fraseAleatoria();
}
trocarFrase();
setInterval(trocarFrase, 30 * 1000);

// ----- Tela cheia -----

el('fullscreenBtn').addEventListener('click', () => {
    const acao = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen?.();
    acao?.catch((erro) => console.warn('Tela cheia indisponível:', erro.message));
});
document.addEventListener('fullscreenchange', () => {
    document.body.classList.toggle('in-fullscreen', Boolean(document.fullscreenElement));
});

// ----- Expiração da sessão: um único agendamento por vez -----

let relogioSessao;
let relogioAviso;

function vigiarSessao() {
    clearTimeout(relogioSessao);
    clearTimeout(relogioAviso);
    const passo = sessao.proximoPasso();

    if (passo.acao === 'expirar') {
        expirarSessao();
        return;
    }
    relogioSessao = setTimeout(vigiarSessao, passo.emMs);
    if (passo.avisoEmMs != null) relogioAviso = setTimeout(avisarExpiracao, passo.avisoEmMs);
}

async function avisarExpiracao() {
    const { isConfirmed } = await Dialogo.abrir({
        title: 'Sua sessão expira em 2 minutos',
        text: 'Deseja continuar logado?',
        icon: 'warning',
        confirmar: 'Continuar sessão',
        cancelar: 'Agora não',
    });
    if (!isConfirmed) return;
    sessao.renovar();
    vigiarSessao();
}

async function expirarSessao() {
    await Dialogo.abrir({
        title: 'Sessão encerrada',
        text: 'Seu tempo de sessão terminou. Faça login novamente.',
        icon: 'info',
        timer: 2200,
    });
    sair();
}

window.addEventListener('clicktime:sessao', vigiarSessao);
window.addEventListener('storage', (evento) => {
    if (Object.values(RegrasSessao.CHAVES).includes(evento.key)) vigiarSessao();
});
vigiarSessao();

// ----- Contagem da sessão no painel -----

let intervaloPainel;
let avisosSonoros = 0; // 1 = já tocou o de 5 min; 2 = já tocou o de 1 min

function tocarAviso(urgente) {
    try {
        const audio = new AudioContext();
        (urgente ? [0, 0.22, 0.44] : [0, 0.2]).forEach((atraso) => {
            const inicio = audio.currentTime + atraso;
            const tom = audio.createOscillator();
            const volume = audio.createGain();
            tom.connect(volume).connect(audio.destination);
            tom.frequency.value = urgente ? 880 : 660;
            volume.gain.setValueAtTime(0.35, inicio);
            volume.gain.exponentialRampToValueAtTime(0.001, inicio + 0.18);
            tom.start(inicio);
            tom.stop(inicio + 0.2);
        });
    } catch {
        // Sem áudio disponível: a cor da caixa já indica a urgência.
    }
}

function mostrarSessao() {
    const minutos = sessao.restanteMs() / 60000;
    el('sessionActiveTimer').textContent = RegrasSessao.formatarHoras(minutos * 60000);
    el('sessionTimerBox').dataset.nivel = minutos <= 2 ? 'critico' : minutos <= 5 ? 'atencao' : 'ok';

    const nivel = minutos <= 1 ? 2 : minutos <= 5 ? 1 : 0;
    if (minutos > 0 && nivel > avisosSonoros) tocarAviso(nivel === 2);
    avisosSonoros = Math.max(avisosSonoros, nivel);
}

function prepararAjusteDeSessao() {
    const maximo = RegrasSessao.AJUSTE_MAXIMO_MIN[perfilAtual];
    const select = el('sessionRemainingSelect');
    el('sessionAdjustBox').hidden = maximo === 0;
    [...select.options].forEach((opcao) => { opcao.disabled = Number(opcao.value) > maximo; });
    const cabem = [...select.options].filter((opcao) => !opcao.disabled && Number(opcao.value) * 60000 <= sessao.restanteMs());
    select.value = (cabem.at(-1) ?? select.options[0]).value;
}

el('sessionAdjustApplyBtn').addEventListener('click', () => {
    const select = el('sessionRemainingSelect');
    const rotulo = select.selectedOptions[0].textContent.trim();
    const ajustou = sessao.reduzirPara(Number(select.value));
    el('sessionAdjustInfo').textContent = ajustou
        ? `✅ Sessão ajustada para ${rotulo} a partir de agora.`
        : 'Seu perfil não permite essa duração.';
    if (!ajustou) return;
    avisosSonoros = 0;
    vigiarSessao();
    mostrarSessao();
});

const carenciaSelect = el('sessionIdleGraceSelect');
function mostrarCarencia() {
    carenciaSelect.value = String(sessao.carenciaMin());
    el('sessionGraceInfo').textContent = `Sem timer ativo, a sessão começa a contar após ${sessao.carenciaMin()} minutos.`;
}
carenciaSelect.addEventListener('change', () => {
    sessao.definirCarencia(Number(carenciaSelect.value));
    mostrarCarencia();
    vigiarSessao();
});
mostrarCarencia();

// ----- Abrir e fechar o painel -----

function abrirPainel() {
    painel.inert = false;
    painel.classList.add('open');
    abrirPainelBtn.setAttribute('aria-expanded', 'true');
    clearInterval(intervaloPainel);
    intervaloPainel = setInterval(mostrarSessao, 1000);
    mostrarSessao();
    prepararAjusteDeSessao();
    mostrarUsuarios();
    el('closeCustomizeBtn').focus();
}

function fecharPainel() {
    if (painel.inert) return;
    const focoEstavaNoPainel = painel.contains(document.activeElement);
    painel.inert = true;
    painel.classList.remove('open');
    abrirPainelBtn.setAttribute('aria-expanded', 'false');
    clearInterval(intervaloPainel);
    if (focoEstavaNoPainel) abrirPainelBtn.focus();
}

abrirPainelBtn.addEventListener('click', () => (painel.inert ? abrirPainel() : fecharPainel()));
el('closeCustomizeBtn').addEventListener('click', fecharPainel);
el('backFromThemesBtn').addEventListener('click', fecharPainel);
document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !document.querySelector('dialog[open]')) fecharPainel();
});
document.addEventListener('pointerdown', (evento) => {
    if (!evento.target.closest('#customizePanel, #openCustomizeBtn, dialog')) fecharPainel();
});

// ----- Cores -----

const seletorCor = el('panelColorPicker');
seletorCor.value = tema.aplicar();
seletorCor.addEventListener('input', () => tema.definir(seletorCor.value));
document.querySelectorAll('[data-preset]').forEach((botao) => {
    botao.addEventListener('click', () => { seletorCor.value = tema.definir(botao.dataset.preset); });
});
el('toggleClassicThemeBtn').addEventListener('click', () => {
    const claro = document.body.classList.toggle('light-theme');
    el('toggleClassicThemeBtn').setAttribute('aria-pressed', String(claro));
});

// ----- Usuários locais (admin) -----

const filtroPerfil = el('adminUsersRoleFilter');
const buscaUsuario = el('adminUsersSearchInput');

function botaoUsuario(texto, classe, rotulo, acao) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = `admin-user-btn ${classe}`;
    botao.textContent = texto;
    botao.setAttribute('aria-label', rotulo);
    botao.addEventListener('click', acao);
    return botao;
}

function mostrarUsuarios() {
    if (perfilAtual !== 'admin') return;
    const busca = buscaUsuario.value.trim().toLowerCase();
    const usuarios = authManager.listarCadastrados()
        .filter((item) => filtroPerfil.value === 'all' || item.role === filtroPerfil.value)
        .filter((item) => [item.fullName, item.username, item.email].some((texto) => texto.toLowerCase().includes(busca)))
        .sort((a, b) => b.createdAt - a.createdAt);

    el('adminUsersList').replaceChildren(...(usuarios.length ? usuarios.map((item) => {
        const bloco = linha('', 'admin-user-item');
        const data = new Date(item.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        const acoes = linha('', 'admin-user-actions');
        acoes.append(
            botaoUsuario('🔐 Editar senha', 'admin-user-btn-edit', `Editar senha de ${item.fullName}`, () => editarSenha(item)),
            botaoUsuario('🗑️ Excluir', 'admin-user-btn-delete', `Excluir ${item.fullName}`, () => excluirUsuario(item)),
        );
        bloco.append(
            linha(`${item.fullName} | ${item.role === 'admin' ? 'Admin' : 'Usuário'}`, 'admin-user-title'),
            linha(`@${item.username} • ${data}`, 'admin-user-meta'),
            acoes,
        );
        return bloco;
    }) : [linha('Nenhum usuário para o filtro selecionado.', 'focus-history-empty')]));
}

// A lista é refeita após cada ação, então o foco volta para um ponto estável.
async function concluirAcao(resultado, titulo) {
    mostrarUsuarios();
    await Dialogo.abrir(resultado.success
        ? { title: titulo, icon: 'success', timer: 1500 }
        : { title: 'Não foi possível concluir', text: resultado.message, icon: 'error' });
    buscaUsuario.focus();
}

async function editarSenha(usuario) {
    const { isConfirmed, value } = await Dialogo.abrir({
        title: `Nova senha para ${usuario.fullName}`,
        campoSenha: 'Senha (mínimo 4 caracteres)',
        validar: erroDeSenha,
        confirmar: 'Salvar',
        cancelar: 'Cancelar',
    });
    if (isConfirmed) concluirAcao(authManager.definirSenha(usuario.id, value), 'Senha atualizada');
}

async function excluirUsuario(usuario) {
    if (usuario.email === sessao.usuario()?.email) {
        Dialogo.abrir({ title: 'Usuário está logado', text: 'Saia desta conta antes de excluí-la.', icon: 'warning' });
        return;
    }
    const { isConfirmed } = await Dialogo.abrir({
        title: 'Excluir usuário?',
        text: `${usuario.fullName} será removido deste navegador.`,
        icon: 'warning',
        confirmar: 'Sim, excluir',
        cancelar: 'Cancelar',
    });
    if (isConfirmed) concluirAcao(authManager.excluir(usuario.id), 'Usuário excluído');
}

filtroPerfil.addEventListener('change', mostrarUsuarios);
buscaUsuario.addEventListener('input', mostrarUsuarios);
el('adminUsersClearSearchBtn').addEventListener('click', () => {
    buscaUsuario.value = '';
    filtroPerfil.value = 'all';
    mostrarUsuarios();
    buscaUsuario.focus();
});
