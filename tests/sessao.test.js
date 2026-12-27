const test = require('node:test');
const assert = require('node:assert/strict');
const { Sessao, avaliar, timerPermitido, formatarHoras, CHAVES } = require('../app/assets/Js/sessao.js');
const { AuthManager } = require('../app/assets/Js/auth-system.js');

const MIN = 60 * 1000;
const HORA = 60 * MIN;

function memoria() {
    const dados = new Map();
    return {
        getItem: (chave) => dados.get(chave) ?? null,
        setItem: (chave, valor) => dados.set(chave, String(valor)),
        removeItem: (chave) => dados.delete(chave),
    };
}

function montar() {
    const relogio = { agora: 1_700_000_000_000 };
    const local = memoria();
    const sessao = new Sessao(local, memoria(), () => relogio.agora);
    return { relogio, local, sessao, auth: new AuthManager(local, sessao, () => relogio.agora) };
}

const cadastro = { fullName: 'Ana Teste', username: 'Ana', password: 'abcd', role: 'user' };

test('sem login não há perfil nem sessão válida', () => {
    const { sessao, local } = montar();
    assert.equal(sessao.perfil(), null);
    assert.equal(sessao.valida(), false);
    for (const lixo of ['{', 'null', '5', '{"role":"admin"}', '{"email":"a","role":"root"}']) {
        local.setItem(CHAVES.usuario, lixo);
        assert.equal(sessao.perfil(), null, lixo);
    }
});

test('login demo define o perfil e a sessão dura 2 horas', () => {
    const { auth, sessao, relogio } = montar();
    assert.equal(auth.login('admin', 'errada').success, false);
    assert.equal(sessao.perfil(), null);
    assert.equal(auth.login(' ADMIN@clicktime.com ', '123456').success, true);
    assert.equal(sessao.perfil(), 'admin');
    relogio.agora += 2 * HORA - 1;
    assert.equal(sessao.valida(), true);
    relogio.agora += 1;
    assert.equal(sessao.valida(), false);
});

test('convidado substitui o login anterior e sair limpa tudo', () => {
    const { auth, sessao } = montar();
    auth.login('usuario', '123456');
    sessao.iniciarConvidado();
    assert.equal(sessao.perfil(), 'guest');
    assert.equal(sessao.valida(), true);
    assert.equal(sessao.restanteMs(), 2 * MIN);
    sessao.encerrar();
    assert.equal(sessao.perfil(), null);
});

test('limite do timer por perfil', () => {
    assert.equal(timerPermitido('admin', 99 * 3600), true);
    assert.equal(timerPermitido('user', 7200), true);
    assert.equal(timerPermitido('user', 7201), false);
    assert.equal(timerPermitido('guest', 2700), true);
    assert.equal(timerPermitido('guest', 2701), false);
    assert.equal(timerPermitido(null, 60), false);
});

test('com timer ativo a sessão não expira', () => {
    const passo = avaliar({ agora: 10 * HORA, timerAtivo: true, ociosaDesde: 0, carenciaMs: 4 * MIN, expiraEm: 1, reduzida: false });
    assert.equal(passo.acao, 'aguardar');
});

test('na carência a sessão é estendida, a menos que tenha sido reduzida', () => {
    const base = { agora: 1000, timerAtivo: false, ociosaDesde: 1000, carenciaMs: 4 * MIN, expiraEm: 1000 + HORA };
    assert.deepEqual(avaliar({ ...base, reduzida: false }), { acao: 'aguardar', emMs: MIN, novaExpiracao: 1000 + 4 * MIN + 2 * HORA });
    assert.deepEqual(avaliar({ ...base, reduzida: true }), { acao: 'aguardar', emMs: MIN });
});

test('após a carência avisa 2 minutos antes e depois expira', () => {
    const base = { agora: HORA, timerAtivo: false, ociosaDesde: 0, carenciaMs: 4 * MIN, reduzida: false };
    assert.deepEqual(avaliar({ ...base, expiraEm: HORA + 10 * MIN }), { acao: 'agendar', emMs: 10 * MIN, avisoEmMs: 8 * MIN });
    assert.deepEqual(avaliar({ ...base, expiraEm: HORA + MIN }), { acao: 'agendar', emMs: MIN, avisoEmMs: null });
    assert.deepEqual(avaliar({ ...base, expiraEm: HORA }), { acao: 'expirar' });
});

test('redução manual respeita o perfil e é desfeita no próximo login', () => {
    const { auth, sessao, local } = montar();
    auth.login('usuario', '123456');
    assert.equal(sessao.reduzirPara(90), false);
    assert.equal(sessao.reduzirPara(5), true);
    assert.equal(sessao.restanteMs(), 5 * MIN);
    auth.login('admin', '123456');
    assert.equal(local.getItem(CHAVES.reduzida), null);
    assert.equal(sessao.reduzirPara(90), true);
    sessao.iniciarConvidado();
    assert.equal(sessao.reduzirPara(5), false);
});

test('carência aceita só 3 ou 4 minutos', () => {
    const { sessao, local } = montar();
    assert.equal(sessao.carenciaMin(), 4);
    sessao.definirCarencia(3);
    assert.equal(sessao.carenciaMin(), 3);
    local.setItem(CHAVES.carencia, '999');
    assert.equal(sessao.carenciaMin(), 4);
});

test('cadastro valida, não repete usuário e some em 24 horas', () => {
    const { auth, relogio } = montar();
    assert.equal(auth.cadastrar({ ...cadastro, password: 'abc' }).success, false);
    assert.equal(auth.cadastrar({ ...cadastro, username: 'admin' }).success, false);
    assert.equal(auth.cadastrar(cadastro).success, true);
    assert.equal(auth.cadastrar(cadastro).success, false);
    assert.equal(auth.login('ana', 'abcd').user.displayName, 'Ana Teste');
    relogio.agora += 24 * HORA;
    assert.equal(auth.listarCadastrados().length, 1);
    relogio.agora += 1;
    assert.equal(auth.login('ana', 'abcd').success, false);
    assert.equal(auth.listarCadastrados().length, 0);
});

test('trocar senha e excluir cadastro', () => {
    const { auth } = montar();
    auth.cadastrar(cadastro);
    const { id } = auth.listarCadastrados()[0];
    assert.equal(auth.definirSenha(id, '123').success, false);
    assert.equal(auth.definirSenha(id, 'nova1').success, true);
    assert.equal(auth.login('ana', 'abcd').success, false);
    assert.equal(auth.login('ana', 'nova1').success, true);
    assert.equal(auth.excluir(id).success, true);
    assert.equal(auth.excluir(id).success, false);
});

test('lista de cadastros corrompida não derruba o login', () => {
    const { auth, local } = montar();
    for (const lixo of ['{', 'null', '{}', '[null,1,{}]']) {
        local.setItem('clicktime_registered_users', lixo);
        assert.deepEqual(auth.listarCadastrados(), [], lixo);
    }
    assert.equal(auth.login('admin', '123456').success, true);
});

test('formatação em horas', () => {
    assert.equal(formatarHoras(0), '00:00:00');
    assert.equal(formatarHoras(-5), '00:00:00');
    assert.equal(formatarHoras(26 * HORA + 61_000), '26:01:01');
});
