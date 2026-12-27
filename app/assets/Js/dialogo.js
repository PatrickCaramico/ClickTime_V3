// Avisos e confirmações com <dialog>, sem dependência externa.
// Dialogo.abrir(opções) resolve com { isConfirmed, value } quando a janela fecha.
(() => {
    const ICONES = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    let atual = null;

    function criar(tag, texto, classe) {
        const el = document.createElement(tag);
        el.textContent = texto;
        if (classe) el.className = classe;
        return el;
    }

    // timer: fecha sozinha (ms). campoSenha: rótulo de um campo de senha. validar(valor): mensagem de erro ou ''.
    function abrir({ title, text = '', icon, timer, cancelar, confirmar = 'OK', campoSenha, validar }) {
        atual?.close();
        return new Promise((resolver) => {
            const janela = criar('dialog', '', 'dialogo');
            const form = document.createElement('form');
            const titulo = criar('h2', title);
            titulo.id = 'dialogo-titulo';
            janela.setAttribute('aria-labelledby', titulo.id);
            if (ICONES[icon]) {
                const icone = criar('div', ICONES[icon], 'dialogo__icone');
                icone.setAttribute('aria-hidden', 'true');
                form.append(icone);
            }
            form.append(titulo);
            if (text) form.append(criar('p', text));

            let campo;
            const erro = criar('p', '', 'dialogo__erro');
            if (campoSenha) {
                const rotulo = criar('label', campoSenha);
                campo = document.createElement('input');
                campo.type = 'password';
                campo.autocomplete = 'off';
                rotulo.append(campo);
                erro.setAttribute('role', 'alert');
                form.append(rotulo, erro);
            }

            const acoes = criar('div', '', 'dialogo__acoes');
            if (cancelar) {
                const botao = criar('button', cancelar, 'dialogo__cancelar');
                botao.type = 'button';
                botao.addEventListener('click', () => janela.close());
                acoes.append(botao);
            }
            const ok = criar('button', confirmar);
            ok.type = 'submit';
            acoes.append(ok);
            form.append(acoes);

            let resultado = { isConfirmed: false };
            form.addEventListener('submit', (evento) => {
                evento.preventDefault();
                const mensagem = campo && validar ? validar(campo.value) : '';
                if (mensagem) {
                    erro.textContent = mensagem;
                    campo.focus();
                    return;
                }
                resultado = { isConfirmed: true, value: campo?.value };
                janela.close();
            });

            const relogio = timer && setTimeout(() => janela.close(), timer);
            janela.addEventListener('close', () => {
                clearTimeout(relogio);
                janela.remove();
                if (atual === janela) atual = null;
                resolver(resultado);
            });

            janela.append(form);
            document.body.append(janela);
            atual = janela;
            janela.showModal();
            (campo ?? ok).focus();
        });
    }

    window.Dialogo = { abrir };
})();
