# ClickTime V3.1

> **Projeto de demonstração. Não use uma senha real.** O login é só ilustrativo: roda no navegador, sem servidor, e as senhas cadastradas ficam em texto puro no `localStorage`. Quem tem acesso ao navegador pode ver e alterar tudo, inclusive o próprio perfil.

Contagem regressiva para sessões de foco, com perfis locais, histórico e personalização de cores.

[![Acesse o projeto online](https://img.shields.io/badge/Acesse_o_projeto_online-000?style=for-the-badge&logo=netlify&logoColor=white)](https://clicktimev3.netlify.app/)

| Login | Timer |
|---|---|
| ![Tela de login com o aviso de demonstração](docs/login.webp) | ![Timer em andamento com barra de progresso](docs/timer.webp) |

## Perfis

| | Admin | Usuário | Convidado |
|---|---|---|---|
| Acesso | `admin` / `123456` | `usuario` / `123456` | Sem senha |
| Duração do timer | Sem limite | Até 2 horas | Até 45 minutos |
| Reduzir a sessão | Até 2 horas | Até 1 hora | Não |
| Gerenciar usuários locais | Sim | Não | Não |

Também é possível criar usuários. Eles ficam só no navegador e são apagados após 24 horas.

## Funcionalidades

- Timer por data e hora, com nome do evento, barra de progresso, som e notificação ao final.
- Histórico dos últimos 20 focos de cada perfil.
- Três paletas, cor personalizada, tema claro/escuro e tela cheia.
- Uso completo pelo teclado, com foco visível, e respeito à preferência de movimento reduzido.
- Nenhuma biblioteca externa. Sem internet, só as fontes do login mudam.

## Regras da sessão

- Dura 2 horas a partir do login.
- Não expira com o timer rodando.
- Sem timer, há uma carência de 3 ou 4 minutos, que devolve as 2 horas completas. Depois dela, a sessão volta a contar.
- Uma redução manual, feita em **Personalizar**, é mantida até renovar a sessão ou entrar de novo.
- Um aviso aparece 2 minutos antes do fim.
- O convidado vê uma contagem de 2 minutos no painel. Ela é apenas ilustrativa e não encerra o acesso.

As regras ficam em `app/assets/Js/sessao.js`.

## Como executar

```bash
git clone https://github.com/PatrickCaramico/ClickTime_V3.git
cd ClickTime_V3
python -m http.server 8000
```

Abra `http://localhost:8000`. Qualquer servidor estático funciona, como o Live Server do VS Code.

## Testes

Com Node 20 ou mais novo:

```bash
node --test
```

Roteiro manual (menos de 5 minutos), antes de publicar:

1. Abra `app/sistema/sistema.html` sem entrar: a página volta para o login.
2. Entre como `usuario` e tente um timer de 3 horas: aparece o limite de 2 horas.
3. Inicie um timer de 1 minuto: ao final, há aviso, som e um item no histórico.
4. Em **Personalizar**, reduza a sessão para 5 minutos: a contagem muda na hora.
5. Escolha uma cor e recarregue: a cor continua e o perfil aparece normalmente.
6. Entre como convidado e tente um timer de 1 hora: aparece o limite de 45 minutos.
7. Crie um usuário e entre com ele. Depois entre como `admin`, troque a senha dele e exclua-o.
8. Só com o teclado, abra e feche **Personalizar** com `Esc`: o foco volta ao botão.

## Estrutura

```text
ClickTime_V3/
├── index.html                  # abre o login
├── app/
│   ├── assets/
│   │   ├── css/                # acesso.css (login) e base.css (comum)
│   │   ├── images/
│   │   └── Js/
│   │       ├── auth-system.js  # login e cadastros locais
│   │       ├── dialogo.js      # avisos e confirmações
│   │       ├── sessao.js       # regras de sessão e limites
│   │       └── tema.js         # cores
│   ├── html/                   # login, cadastro e "como funciona"
│   └── sistema/                # timer e painel de personalização
├── docs/                       # capturas de tela
└── tests/
    └── sessao.test.js
```

## Status

Concluído, em manutenção.

## Autor

**Patrick Souza**: [GitHub](https://github.com/PatrickCaramico) · [LinkedIn](https://www.linkedin.com/in/patrickcaramico/)
