const campo = (id) => document.getElementById(id);

campo('fullName').focus();

campo('backToLoginBtn').addEventListener('click', () => {
    window.location.href = './login.html';
});

campo('registerForm').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const resultado = authManager.cadastrar({
        fullName: campo('fullName').value,
        username: campo('username').value,
        password: campo('password').value,
        role: campo('role').value,
    });

    const erro = campo('registerError');
    erro.textContent = resultado.message ?? '';
    erro.hidden = resultado.success;
    if (!resultado.success) return;

    await Dialogo.abrir({ title: 'Usuário criado', text: 'Agora é só entrar com ele.', icon: 'success', timer: 1800 });
    window.location.href = './login.html';
});
