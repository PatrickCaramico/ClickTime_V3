// Regras de sessão e limites por perfil. Único lugar que lê e grava as chaves de sessão.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else {
        root.RegrasSessao = api;
        root.sessao = new api.Sessao(root.localStorage, root.sessionStorage);
    }
})(typeof self !== 'undefined' ? self : this, function () {
    const MINUTO = 60 * 1000;
    const DURACAO_MS = 120 * MINUTO;
    const AVISO_MS = 2 * MINUTO;
    const CONVIDADO_MS = 2 * MINUTO;
    const CARENCIAS_MIN = [3, 4];
    const CARENCIA_PADRAO_MIN = 4;

    // null = sem limite
    const LIMITE_TIMER_SEGUNDOS = { admin: null, user: 2 * 60 * 60, guest: 45 * 60 };
    const AJUSTE_MAXIMO_MIN = { admin: 120, user: 60, guest: 0 };

    const CHAVES = {
        usuario: 'clicktime_user',
        expiraEm: 'clicktime_session_expires_at',
        reduzida: 'clicktime_session_manually_reduced',
        timerAtivo: 'clicktime_timer_active',
        ociosaDesde: 'clicktime_timer_idle_since',
        carencia: 'clicktime_session_idle_grace_minutes',
        convidado: 'clicktime_guest_mode',
        fimConvidado: 'clicktime_guest_session_end',
    };

    // Decide o próximo passo da sessão:
    //   aguardar -> reavaliar em emMs (timer rodando ou carência)
    //   agendar  -> avisar em avisoEmMs (null = sem aviso) e encerrar em emMs
    //   expirar  -> encerrar agora
    // novaExpiracao, quando presente, deve ser gravada.
    function avaliar({ agora, timerAtivo, ociosaDesde, carenciaMs, expiraEm, reduzida }) {
        if (timerAtivo) return { acao: 'aguardar', emMs: 30 * 1000 };

        const carenciaRestante = ociosaDesde + carenciaMs - agora;
        if (carenciaRestante > 0) {
            const minimo = agora + carenciaRestante + DURACAO_MS;
            const decisao = { acao: 'aguardar', emMs: Math.min(carenciaRestante, MINUTO) };
            if (!reduzida && !(expiraEm >= minimo)) decisao.novaExpiracao = minimo;
            return decisao;
        }

        if (!expiraEm) {
            return { acao: 'agendar', emMs: DURACAO_MS, avisoEmMs: DURACAO_MS - AVISO_MS, novaExpiracao: agora + DURACAO_MS };
        }

        const restante = expiraEm - agora;
        if (restante <= 0) return { acao: 'expirar' };
        return { acao: 'agendar', emMs: restante, avisoEmMs: restante > AVISO_MS ? restante - AVISO_MS : null };
    }

    const timerPermitido = (perfil, segundos) =>
        LIMITE_TIMER_SEGUNDOS[perfil] === null || segundos <= LIMITE_TIMER_SEGUNDOS[perfil];

    function formatarHoras(ms) {
        const total = Math.max(0, Math.floor(ms / 1000));
        return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
            .map((n) => String(n).padStart(2, '0')).join(':');
    }

    class Sessao {
        constructor(local, aba, relogio = Date.now) {
            this.local = local;
            this.aba = aba;
            this.agora = relogio;
        }

        usuario() {
            try {
                const dados = JSON.parse(this.local.getItem(CHAVES.usuario));
                const valido = typeof dados?.email === 'string' && ['admin', 'user'].includes(dados.role);
                return valido ? dados : null;
            } catch {
                return null;
            }
        }

        // 'admin', 'user', 'guest' ou null (ninguém entrou)
        perfil() {
            const usuario = this.usuario();
            if (usuario) return usuario.role;
            return this.aba.getItem(CHAVES.convidado) === '1' ? 'guest' : null;
        }

        // Usada ao abrir a página: exige um perfil e, fora do modo convidado, prazo em dia.
        valida() {
            const perfil = this.perfil();
            return perfil === 'guest' || (perfil !== null && this.expiraEm() > this.agora());
        }

        expiraEm() {
            return Number(this.local.getItem(CHAVES.expiraEm)) || 0;
        }

        iniciar(usuario) {
            this.encerrar();
            this.local.setItem(CHAVES.usuario, JSON.stringify(usuario));
            this.renovar();
        }

        iniciarConvidado() {
            this.encerrar();
            this.aba.setItem(CHAVES.convidado, '1');
        }

        encerrar() {
            [CHAVES.usuario, CHAVES.expiraEm, CHAVES.reduzida].forEach((chave) => this.local.removeItem(chave));
            [CHAVES.convidado, CHAVES.fimConvidado].forEach((chave) => this.aba.removeItem(chave));
        }

        renovar() {
            this.local.removeItem(CHAVES.reduzida);
            this.local.setItem(CHAVES.expiraEm, String(this.agora() + DURACAO_MS));
        }

        // Devolve false se o perfil não puder usar essa duração.
        reduzirPara(minutos) {
            if (!(minutos > 0 && minutos <= AJUSTE_MAXIMO_MIN[this.perfil()])) return false;
            this.local.setItem(CHAVES.reduzida, '1');
            this.local.setItem(CHAVES.expiraEm, String(this.agora() + minutos * MINUTO));
            return true;
        }

        timerAtivo() {
            return this.local.getItem(CHAVES.timerAtivo) === '1';
        }

        marcarTimer(ativo) {
            this.local.setItem(CHAVES.timerAtivo, ativo ? '1' : '0');
            this.reiniciarCarencia();
        }

        reiniciarCarencia() {
            this.local.setItem(CHAVES.ociosaDesde, String(this.agora()));
        }

        carenciaMin() {
            const minutos = Number(this.local.getItem(CHAVES.carencia));
            return CARENCIAS_MIN.includes(minutos) ? minutos : CARENCIA_PADRAO_MIN;
        }

        definirCarencia(minutos) {
            this.local.setItem(CHAVES.carencia, String(minutos));
            this.reiniciarCarencia();
        }

        // Avalia e já grava a nova expiração, se houver.
        proximoPasso() {
            const decisao = avaliar({
                agora: this.agora(),
                timerAtivo: this.timerAtivo(),
                ociosaDesde: Number(this.local.getItem(CHAVES.ociosaDesde)) || 0,
                carenciaMs: this.carenciaMin() * MINUTO,
                expiraEm: this.expiraEm(),
                reduzida: this.local.getItem(CHAVES.reduzida) === '1',
            });
            if (decisao.novaExpiracao) this.local.setItem(CHAVES.expiraEm, String(decisao.novaExpiracao));
            return decisao;
        }

        // Tempo mostrado no painel. O convidado vê uma contagem curta, contada a partir da primeira consulta.
        restanteMs() {
            if (this.perfil() !== 'guest') return this.expiraEm() - this.agora();
            let fim = Number(this.aba.getItem(CHAVES.fimConvidado));
            if (!fim) {
                fim = this.agora() + CONVIDADO_MS;
                this.aba.setItem(CHAVES.fimConvidado, String(fim));
            }
            return fim - this.agora();
        }
    }

    return { CHAVES, LIMITE_TIMER_SEGUNDOS, AJUSTE_MAXIMO_MIN, avaliar, timerPermitido, formatarHoras, Sessao };
});
