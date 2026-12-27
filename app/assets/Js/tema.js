// Cores do ClickTime. Guarda o nome de uma paleta pronta ou uma cor #RRGGBB.
(() => {
    const CHAVE = 'clicktime_theme';
    const COR_PADRAO = '#2e8ae6';
    const PALETAS = {
        professional: { primaria: '#4f46e5', fundo: '#1e293b', texto: '#e2e8f0' },
        energy: { primaria: '#f97316', fundo: '#7c2d12', texto: '#fff7ed' },
        relax: { primaria: '#10b981', fundo: '#064e3b', texto: '#ecfdf5' },
    };

    function escurecer(hex, quanto) {
        const canais = hex.match(/\w\w/g).map((par) => Math.max(0, Number.parseInt(par, 16) - quanto));
        return `#${canais.map((canal) => canal.toString(16).padStart(2, '0')).join('')}`;
    }

    function ler() {
        const salvo = localStorage.getItem(CHAVE);
        return Object.hasOwn(PALETAS, salvo ?? '') || /^#[0-9a-f]{6}$/i.test(salvo ?? '') ? salvo : COR_PADRAO;
    }

    // Devolve a cor primária aplicada.
    function aplicar(tema = ler()) {
        const paleta = PALETAS[tema] ?? { primaria: tema, fundo: escurecer(tema, 45), texto: '#f8fafc' };
        const estilo = document.documentElement.style;
        estilo.setProperty('--app-primary', paleta.primaria);
        estilo.setProperty('--app-bg', paleta.fundo);
        estilo.setProperty('--app-text', paleta.texto);
        return paleta.primaria;
    }

    window.tema = {
        aplicar,
        definir(novo) {
            localStorage.setItem(CHAVE, novo);
            return aplicar(novo);
        },
    };
    aplicar();
})();
