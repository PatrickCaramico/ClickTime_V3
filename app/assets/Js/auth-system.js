// Autenticação de DEMONSTRAÇÃO: roda inteira no navegador e não protege nada.
// As senhas ficam em texto puro no localStorage. Não use uma senha real.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else Object.assign(root, api, { authManager: new api.AuthManager(root.localStorage, root.sessao) });
})(typeof self !== 'undefined' ? self : this, function () {
    const CHAVE_USUARIOS = 'clicktime_registered_users';
    const VALIDADE_CADASTRO_MS = 24 * 60 * 60 * 1000;
    const SENHA_MINIMA = 4;

    const USUARIOS_DEMO = [
        { email: 'admin@clicktime.com', username: 'admin', password: '123456', role: 'admin', displayName: 'Administrador' },
        { email: 'usuario@clicktime.com', username: 'usuario', password: '123456', role: 'user', displayName: 'Usuário' },
    ];

    const FRASES = [
        'Você está no caminho certo, continue focado! 🚀',
        'Cada segundo conta, aproveite seu tempo! ⏱️',
        'Foco total = Resultados extraordinários! 💪',
        'Você é capaz de tudo que se propuser! ✨',
        'Concentração é a chave do sucesso! 🔑',
        'Sua dedicação vai dar frutos! 🌱',
        'Você está fazendo um ótimo trabalho! 👏',
        'Mantenha a persistência, o sucesso vem! 🎯',
        'Seu esforço vale a pena! 💎',
        'Você merece este momento de foco! 🌟',
    ];

    const fraseAleatoria = () => FRASES[Math.floor(Math.random() * FRASES.length)];
    const normalizar = (texto) => String(texto ?? '').trim().toLowerCase();
    const erroDeSenha = (senha) =>
        (String(senha ?? '').trim().length < SENHA_MINIMA ? `A senha deve ter pelo menos ${SENHA_MINIMA} caracteres.` : '');

    class AuthManager {
        constructor(armazenamento, sessao, relogio = Date.now) {
            this.armazenamento = armazenamento;
            this.sessao = sessao;
            this.agora = relogio;
        }

        // Cadastros das últimas 24 h. Os vencidos ou inválidos são apagados na leitura.
        listarCadastrados() {
            let lista;
            try {
                lista = JSON.parse(this.armazenamento.getItem(CHAVE_USUARIOS)) ?? [];
            } catch {
                lista = [];
            }
            const validos = (Array.isArray(lista) ? lista : []).filter((item) =>
                ['id', 'fullName', 'email', 'username', 'password'].every((campo) => typeof item?.[campo] === 'string')
                && ['admin', 'user'].includes(item.role)
                && this.agora() - Number(item.createdAt) <= VALIDADE_CADASTRO_MS);
            if (validos.length !== lista.length) this.salvarCadastrados(validos);
            return validos;
        }

        salvarCadastrados(lista) {
            this.armazenamento.setItem(CHAVE_USUARIOS, JSON.stringify(lista));
        }

        buscarCadastrado(identificador) {
            const alvo = normalizar(identificador);
            return this.listarCadastrados().find((item) => alvo === item.email || alvo === item.username) ?? null;
        }

        cadastrar({ fullName, username, password, role }) {
            const nome = String(fullName ?? '').trim();
            const usuario = normalizar(username);
            if (nome.length < 3) return { success: false, message: 'Informe nome e sobrenome válidos.' };
            if (usuario.length < 3) return { success: false, message: 'Informe um usuário válido (mínimo 3 caracteres).' };
            if (erroDeSenha(password)) return { success: false, message: erroDeSenha(password) };

            const emUso = this.buscarCadastrado(usuario)
                || USUARIOS_DEMO.some((item) => usuario === item.username || usuario === item.email);
            if (emUso) return { success: false, message: 'Este usuário já está em uso.' };

            this.salvarCadastrados([...this.listarCadastrados(), {
                id: `u_${this.agora()}`,
                fullName: nome,
                email: `${usuario}@clicktime.local`,
                username: usuario,
                password: String(password).trim(),
                role: role === 'admin' ? 'admin' : 'user',
                createdAt: this.agora(),
            }]);
            return { success: true };
        }

        definirSenha(id, senha) {
            if (erroDeSenha(senha)) return { success: false, message: erroDeSenha(senha) };
            const lista = this.listarCadastrados();
            const alvo = lista.find((item) => item.id === id);
            if (!alvo) return { success: false, message: 'Usuário não encontrado.' };
            alvo.password = String(senha).trim();
            this.salvarCadastrados(lista);
            return { success: true };
        }

        excluir(id) {
            const lista = this.listarCadastrados();
            const restantes = lista.filter((item) => item.id !== id);
            if (restantes.length === lista.length) return { success: false, message: 'Usuário não encontrado.' };
            this.salvarCadastrados(restantes);
            return { success: true };
        }

        login(identificador, senha) {
            const alvo = normalizar(identificador);
            const conta = this.buscarCadastrado(alvo)
                ?? USUARIOS_DEMO.find((item) => alvo === item.email || alvo === item.username);
            // O cadastro remove espaços nas pontas da senha; o login aceita as duas formas.
            if (!conta || ![senha, String(senha).trim()].includes(conta.password)) {
                return { success: false, message: 'Credenciais inválidas.' };
            }
            const user = { email: conta.email, role: conta.role, displayName: conta.displayName ?? conta.fullName };
            this.sessao.iniciar(user);
            return { success: true, user };
        }
    }

    return { AuthManager, fraseAleatoria, erroDeSenha };
});
