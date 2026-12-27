const porId = (id) => document.getElementById(id);

const form = porId('loginForm');
const errorAlert = porId('errorAlert');
const successAlert = porId('successAlert');
const forgotModal = porId('forgotPasswordModal');
const forgotError = porId('forgotError');
const captchaAnswer = porId('captchaAnswer');

let respostaDoDesafio = 0;

function mostrar(elemento, mensagem) {
    elemento.textContent = mensagem;
    elemento.hidden = !mensagem;
}

function irParaSistema() {
    window.location.href = '../sistema/sistema.html';
}

// Abrir esta tela sempre encerra a sessão anterior.
sessao.encerrar();
porId('email').focus();

form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const usuario = porId('email').value.trim();
    const senha = porId('password').value;
    const resultado = usuario && senha
        ? authManager.login(usuario, senha)
        : { success: false, message: 'Preencha usuário e senha.' };

    mostrar(errorAlert, resultado.success ? '' : resultado.message);
    if (!resultado.success) return;

    mostrar(successAlert, 'Login realizado com sucesso! ✅');
    form.classList.add('loading');
    await Dialogo.abrir({
        title: `Bem-vindo, ${resultado.user.displayName}! 👋`,
        text: `Você entrou como ${resultado.user.role === 'admin' ? 'Administrador' : 'Usuário'}.`,
        icon: 'success',
        timer: 2000,
    });
    irParaSistema();
});

porId('createUserBtn').addEventListener('click', () => {
    window.location.href = './criar_usuario.html';
});

porId('guestModeBtn').addEventListener('click', async () => {
    const { isConfirmed } = await Dialogo.abrir({
        title: 'Modo Convidado 🚀',
        text: 'Você entra sem cadastro, com timer de até 45 minutos.',
        icon: 'info',
        confirmar: 'Continuar',
        cancelar: 'Cancelar',
    });
    if (!isConfirmed) return;
    sessao.iniciarConvidado();
    irParaSistema();
});

// ----- Recuperação de acesso (cadastros locais) -----

function novoDesafio() {
    const [a, b] = [0, 0].map(() => Math.floor(Math.random() * 50) + 1);
    respostaDoDesafio = a + b;
    porId('captchaChallenge').textContent = `${a} + ${b} = ?`;
    captchaAnswer.value = '';
}

porId('forgotPasswordBtn').addEventListener('click', () => {
    porId('forgotEmail').value = porId('email').value;
    mostrar(forgotError, '');
    novoDesafio();
    forgotModal.showModal();
});

porId('forgotCancelBtn').addEventListener('click', () => forgotModal.close());
forgotModal.addEventListener('click', (evento) => {
    if (evento.target === forgotModal) forgotModal.close();
});

porId('forgotForm').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const identificador = porId('forgotEmail').value.trim();
    mostrar(forgotError, '');

    if (!identificador) {
        mostrar(forgotError, 'Digite seu usuário ou e-mail.');
        return;
    }
    if (Number.parseInt(captchaAnswer.value, 10) !== respostaDoDesafio) {
        mostrar(forgotError, 'Resultado incorreto. Tente o novo desafio.');
        novoDesafio();
        captchaAnswer.focus();
        return;
    }

    const conta = authManager.buscarCadastrado(identificador);
    if (!conta) {
        mostrar(forgotError, 'Usuário não encontrado entre os criados neste navegador nas últimas 24 horas.');
        return;
    }

    forgotModal.close();
    const { isConfirmed, value } = await Dialogo.abrir({
        title: 'Definir nova senha',
        campoSenha: `Nova senha para ${conta.username} (mínimo 4 caracteres)`,
        validar: erroDeSenha,
        confirmar: 'Salvar nova senha',
        cancelar: 'Cancelar',
    });
    if (!isConfirmed) return;

    const resultado = authManager.definirSenha(conta.id, value);
    Dialogo.abrir(resultado.success
        ? { title: 'Senha atualizada', text: 'Use a nova senha para entrar.', icon: 'success', timer: 1800 }
        : { title: 'Não foi possível redefinir', text: resultado.message, icon: 'error' });
});
