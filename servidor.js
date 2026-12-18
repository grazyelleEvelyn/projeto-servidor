
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

// Função para enviar arquivos ao navegador
function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const caminho = path.join(__dirname, arquivo);

    const conteudo = fs.readFileSync(caminho);

    resposta.writeHead(status, {
        "Content-Type": tipo
    });

    resposta.end(conteudo);
}

// Função para carregar os estudantes do JSON
function carregarEstudantes() {
    const texto = fs.readFileSync(
        path.join(__dirname, "dados", "estudantes.json"),
        "utf-8"
    );

    return JSON.parse(texto);
}

// Função para verificar matrícula e senha
function autenticar(matricula, senha) {
    const estudantes = carregarEstudantes();

    for (let i = 0; i < estudantes.length; i++) {
        const estudante = estudantes[i];

        if (
            estudante.matricula === matricula &&
            estudante.senha === senha
        ) {
            return estudante;
        }
    }

    return null;
}

// Função para proteger os textos exibidos no HTML
function escaparHTML(valor) {
    return String(valor ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

// Função para gerar o portal do estudante
function gerarPortal(estudante) {
    let linhas = "";

    const livros = estudante["meus livros"] || [];

    for (let i = 0; i < livros.length; i++) {
        const livro = livros[i];

        linhas += `
            <tr>
                <td>${escaparHTML(livro.nome)}</td>
                <td>${escaparHTML(livro["autor(a)"])}</td>
                <td>${escaparHTML(livro["data de publicação"])}</td>
                <td>${escaparHTML(livro.sinopse)}</td>
                <td>${escaparHTML(livro.emprestimo)}</td>
                <td>${escaparHTML(livro["devolução"])}</td>
            </tr>`;
    }

    // Verifica se o estudante possui livros emprestados
    if (livros.length === 0) {
        linhas = `
            <tr>
                <td colspan="6">Nenhum livro emprestado.</td>
            </tr>`;
    }

    // Carrega o HTML do portal
    let html = fs.readFileSync(
        path.join(__dirname, "paginas", "portal.html"),
        "utf-8"
    );

    // Substitui os marcadores pelas informações do estudante
    html = html.replace(
        "{{NOME}}",
        () => escaparHTML(estudante.nome)
    );

    html = html.replace(
        "{{MATRICULA}}",
        () => escaparHTML(estudante.matricula)
    );

    html = html.replaceAll(
        "{{CURSO}}",
        () => escaparHTML(estudante.curso)
    );

    html = html.replaceAll(
        "{{MODULO}}",
        () => escaparHTML(estudante.modulo)
    );

    html = html.replace(
        "{{TOTAL}}",
        () => String(livros.length)
    );

    html = html.replace(
        "{{LIVROS}}",
        () => linhas
    );

    return html;
}

// Função para processar o formulário de login
function processarLogin(requisicao, resposta) {
    let dados = "";

    requisicao.setEncoding("utf8");

    requisicao.on("data", function (parte) {
        dados += parte;
    });

    requisicao.on("end", function () {
        try {
            const formulario = new URLSearchParams(dados);

            const matricula = formulario.get("matricula");
            const senha = formulario.get("senha");

            const estudante = autenticar(matricula, senha);

            resposta.setHeader("Cache-Control", "no-store");

            // Verifica se o estudante foi encontrado
            if (estudante === null) {
                console.log("Acesso negado");

                enviarArquivo(
                    resposta,
                    "paginas/erro.html",
                    "text/html; charset=utf-8",
                    401
                );

            } else {
                console.log(
                    "Acesso autorizado: " + estudante.matricula
                );

                const html = gerarPortal(estudante);

                resposta.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8"
                });

                resposta.end(html);
            }

        } catch (erro) {
            console.error("Erro:", erro);

            resposta.writeHead(500, {
                "Content-Type": "text/plain; charset=utf-8"
            });

            resposta.end("Erro interno do servidor");
        }
    });
}

// Criação do servidor HTTP
const servidor = http.createServer(function (requisicao, resposta) {

    // Solicitações GET: carregar páginas, CSS e JavaScript
    if (requisicao.method === "GET") {

        if (
            requisicao.url === "/" ||
            requisicao.url === "/index.html"
        ) {
            enviarArquivo(
                resposta,
                "index.html",
                "text/html; charset=utf-8"
            );

            return;
        }

        else if (requisicao.url === "/estilo.css") {
            enviarArquivo(
                resposta,
                "estilo.css",
                "text/css; charset=utf-8"
            );

            return;
        }

        else if (requisicao.url === "/app.js") {
            enviarArquivo(
                resposta,
                "app.js",
                "text/javascript; charset=utf-8"
            );

            return;
        }
    }

    // Solicitação POST: processar o login
    else if (
        requisicao.method === "POST" &&
        requisicao.url === "/login"
    ) {
        processarLogin(requisicao, resposta);
        return;
    }

    // Caso a página solicitada não exista
    resposta.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8"
    });

    resposta.end("Página não encontrada");
});

// Inicialização do servidor
servidor.listen(3000, "127.0.0.1", function () {
    console.log("Servidor iniciado em http://localhost:3000");
});
