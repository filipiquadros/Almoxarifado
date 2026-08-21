import Fastify from "fastify";
import { Pool } from "pg";
import cors from "@fastify/cors";

const sql = new Pool({
    user: "postgres",
    password: "1234",
    host: "localhost",
    port: 5432,
    database: "almoxarifado"
});

const servidor = Fastify();

servidor.register(cors, {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
});

servidor.get("/usuarios", async (request, reply) => {
    try {
        const result = await sql.query('SELECT id, nome, email, tipo FROM usuario ORDER BY id ASC');
        return reply.status(200).send(result.rows);
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao buscar usuários no banco de dados', details: err.message });
    }
});

servidor.post('/usuarios', async (request, reply) => {
    const { nome, email, senha, tipo } = request.body || {};

    if (!nome || !email || !senha) {
        return reply.status(400).send({ error: 'Campos "nome", "email" e "senha" são obrigatórios!' });
    }

    try {
        const existe = await sql.query('SELECT id FROM usuario WHERE email = $1', [email]);
        if (existe.rows.length > 0) {
            return reply.status(400).send({ error: 'Este e-mail já está cadastrado no sistema!' });
        }

        const tipoUsuario = tipo || 'almoxarife';
        const resultado = await sql.query(
            'INSERT INTO usuario (nome, email, senha, tipo) VALUES ($1, $2, $3, $4) RETURNING id, nome, email, tipo',
            [nome, email, senha, tipoUsuario]
        );

        return reply.status(201).send({
            message: 'Usuário cadastrado com sucesso!',
            usuario: resultado.rows[0]
        });
    } catch (err) {
        return reply.status(500).send({ error: 'Erro interno ao cadastrar usuário', details: err.message });
    }
});

servidor.put('/usuarios/:id', async (request, reply) => {
    const { id } = request.params;
    const { nome, email, senha } = request.body || {};

    if (!id || isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido fornecido!' });
    }

    if (!nome || !email || !senha) {
        return reply.status(400).send({ error: 'Campos "nome", "email" e "senha" são obrigatórios!' });
    }

    try {
        const existe = await sql.query('SELECT id FROM usuario WHERE id = $1', [id]);
        if (existe.rows.length === 0) {
            return reply.status(404).send({ error: 'Usuário não encontrado no banco de dados!' });
        }

        await sql.query(
            'UPDATE usuario SET nome = $1, email = $2, senha = $3 WHERE id = $4',
            [nome, email, senha, id]
        );

        return reply.status(200).send({ message: 'Usuário alterado com sucesso!' });
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao atualizar usuário', details: err.message });
    }
});

servidor.delete('/usuarios/:id', async (request, reply) => {
    const { id } = request.params;

    if (!id || isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido!' });
    }

    try {
        const existe = await sql.query('SELECT id FROM usuario WHERE id = $1', [id]);
        if (existe.rows.length === 0) {
            return reply.status(404).send({ error: 'Usuário não existe no banco!' });
        }

        await sql.query('DELETE FROM usuario WHERE id = $1', [id]);
        return reply.status(200).send({ message: 'Usuário removido com sucesso!' });
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao remover usuário (verifique dependências de histórico)', details: err.message });
    }
});

servidor.post('/login', async (request, reply) => {
    const { email, senha } = request.body || {};

    if (!email || !senha) {
        return reply.status(400).send({ error: 'Campos e-mail e senha são obrigatórios para realizar login!' });
    }

    try {
        const usuarioQuery = await sql.query('SELECT * FROM usuario WHERE email = $1', [email]);
        
        if (usuarioQuery.rows.length === 0) {
            return reply.status(401).send({ error: 'Falha na autenticação: E-mail não encontrado no sistema.' });
        }

        const usuario = usuarioQuery.rows[0];

        if (usuario.senha !== senha) {
            return reply.status(401).send({ error: 'Falha na autenticação: Senha incorreta.' });
        }

        return reply.status(200).send({
            message: 'Autenticação realizada com sucesso!',
            operador: {
                id: usuario.id,
                nome: usuario.nome,
                email: usuario.email,
                tipo: usuario.tipo
            }
        });
    } catch (err) {
        return reply.status(500).send({ error: 'Erro no servidor ao processar o login', details: err.message });
    }
});

servidor.post('/logout', async (request, reply) => {
    return reply.status(200).send({ message: 'Sessão encerrada com sucesso. Redirecionando para a tela de autenticação.' });
});

servidor.post('/produtos', async (request, reply) => {
    const { nome, descricao, tamanho, peso, caracteristicas_material, quantidade_atual, estoque_minimo } = request.body || {};

    if (!nome || typeof nome !== 'string' || nome.trim() === '') {
        return reply.status(400).send({ error: 'O nome do produto é obrigatório e deve ser um texto válido!' });
    }

    const qtdAtual = Number(quantidade_atual ?? 0);
    const estqMin = Number(estoque_minimo ?? 0);
    const pesoNum = peso ? Number(peso) : null;

    if (isNaN(qtdAtual) || qtdAtual < 0 || isNaN(estqMin) || estqMin < 0) {
        return reply.status(400).send({ error: 'Quantidade atual e Estoque mínimo devem ser números maiores ou iguais a zero!' });
    }

    try {
        const query = `
            INSERT INTO produtos (nome, descricao, tamanho, peso, caracteristicas_material, quantidade_atual, estoque_minimo)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *;
        `;
        const result = await sql.query(query, [
            nome.trim(),
            descricao || null,
            tamanho || null,
            pesoNum,
            caracteristicas_material || null,
            qtdAtual,
            estqMin
        ]);

        return reply.status(201).send({
            message: 'Produto cadastrado com sucesso!',
            produto: result.rows[0]
        });
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao cadastrar produto no banco', details: err.message });
    }
});

servidor.get('/produtos', async (request, reply) => {
    const { busca } = request.query || {};

    try {
        let query = 'SELECT * FROM produtos';
        let params = [];

        if (busca && busca.trim() !== '') {
            query += ' WHERE nome ILIKE $1 OR descricao ILIKE $1 OR caracteristicas_material ILIKE $1';
            params.push(`%${busca.trim()}%`);
        }

        query += ' ORDER BY id ASC';

        const result = await sql.query(query, params);
        return reply.status(200).send(result.rows);
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao listar produtos', details: err.message });
    }
});

servidor.get('/produtos/ordenados', async (request, reply) => {
    try {
        const result = await sql.query('SELECT * FROM produtos');
        
        const produtosOrdenados = result.rows.sort((a, b) => {
            return a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' });
        });

        return reply.status(200).send(produtosOrdenados);
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao buscar produtos ordenados', details: err.message });
    }
});

servidor.get('/produtos/:id', async (request, reply) => {
    const { id } = request.params;

    try {
        const result = await sql.query('SELECT * FROM produtos WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            return reply.status(404).send({ error: 'Produto não encontrado!' });
        }
        return reply.status(200).send(result.rows[0]);
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao buscar produto', details: err.message });
    }
});

servidor.put('/produtos/:id', async (request, reply) => {
    const { id } = request.params;
    const { nome, descricao, tamanho, peso, caracteristicas_material, quantidade_atual, estoque_minimo } = request.body || {};

    if (!id || isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido!' });
    }

    if (!nome || typeof nome !== 'string' || nome.trim() === '') {
        return reply.status(400).send({ error: 'Nome do produto é obrigatório para atualização!' });
    }

    try {
        const existe = await sql.query('SELECT id FROM produtos WHERE id = $1', [id]);
        if (existe.rows.length === 0) {
            return reply.status(404).send({ error: 'Produto não existe no banco de dados!' });
        }

        const query = `
            UPDATE produtos
            SET nome = $1, descricao = $2, tamanho = $3, peso = $4,
                caracteristicas_material = $5, quantidade_atual = $6, estoque_minimo = $7
            WHERE id = $8
            RETURNING *;
        `;

        const result = await sql.query(query, [
            nome.trim(),
            descricao || null,
            tamanho || null,
            peso ? Number(peso) : null,
            caracteristicas_material || null,
            Number(quantidade_atual ?? 0),
            Number(estoque_minimo ?? 0),
            id
        ]);

        return reply.status(200).send({
            message: 'Produto atualizado com sucesso!',
            produto: result.rows[0]
        });
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao atualizar produto', details: err.message });
    }
});

servidor.delete('/produtos/:id', async (request, reply) => {
    const { id } = request.params;

    if (!id || isNaN(id)) {
        return reply.status(400).send({ error: 'ID do produto é obrigatório e deve ser numérico!' });
    }

    try {
        const existe = await sql.query('SELECT id FROM produtos WHERE id = $1', [id]);
        if (existe.rows.length === 0) {
            return reply.status(404).send({ error: 'Produto não existe no banco de dados!' });
        }

        await sql.query('DELETE FROM produtos WHERE id = $1', [id]);
        return reply.status(200).send({ message: 'Produto removido com sucesso!' });
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao deletar produto', details: err.message });
    }
});

servidor.post('/movimentacoes', async (request, reply) => {
    const { produto_id, usuario_id, tipo, quantidade } = request.body || {};

    if (!produto_id || !usuario_id || !tipo || !quantidade) {
        return reply.status(400).send({ error: 'Campos "produto_id", "usuario_id", "tipo" e "quantidade" são obrigatórios!' });
    }

    const qtdNum = Number(quantidade);
    if (isNaN(qtdNum) || qtdNum <= 0) {
        return reply.status(400).send({ error: 'A quantidade movimentada deve ser um número inteiro maior que zero!' });
    }

    const tipoNormalizado = String(tipo).toLowerCase();
    if (tipoNormalizado !== 'entrada' && tipoNormalizado !== 'saida') {
        return reply.status(400).send({ error: 'O tipo da operação deve ser "entrada" ou "saida"!' });
    }

    try {
        const usrCheck = await sql.query('SELECT id, nome FROM usuario WHERE id = $1', [usuario_id]);
        if (usrCheck.rows.length === 0) {
            return reply.status(404).send({ error: 'Operador/Usuário não encontrado!' });
        }

        const prodCheck = await sql.query('SELECT id, nome, quantidade_atual, estoque_minimo FROM produtos WHERE id = $1', [produto_id]);
        if (prodCheck.rows.length === 0) {
            return reply.status(404).send({ error: 'Produto não encontrado!' });
        }

        const produto = prodCheck.rows[0];
        let novaQuantidade = produto.quantidade_atual;

        if (tipoNormalizado === 'entrada') {
            novaQuantidade += qtdNum;
        } else { 
            if (produto.quantidade_atual < qtdNum) {
                return reply.status(400).send({
                    error: `Estoque insuficiente! Saldo atual do produto '${produto.nome}' é ${produto.quantidade_atual}, tentativa de saída: ${qtdNum}.`
                });
            }
            novaQuantidade -= qtdNum;
        }

        await sql.query('UPDATE produtos SET quantidade_atual = $1 WHERE id = $2', [novaQuantidade, produto_id]);

        const movResult = await sql.query(
            `INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, data_operacao)
            VALUES ($1, $2, $3, $4, NOW())
             RETURNING *`,
            [produto_id, usuario_id, tipoNormalizado, qtdNum]
        );

        let disparoAlerta = false;
        let mensagemAlerta = null;

        if (tipoNormalizado === 'saida' && novaQuantidade <= produto.estoque_minimo) {
            disparoAlerta = true;
            mensagemAlerta = `⚠️ ALERTA DE ESTOQUE MÍNIMO: O saldo do produto "${produto.nome}" (ID: ${produto.id}) caiu para ${novaQuantidade}, que está igual ou abaixo do estoque mínimo configurado (${produto.estoque_minimo})!`;
        }

        return reply.status(201).send({
            message: 'Movimentação registrada com sucesso!',
            movimentacao: movResult.rows[0],
            saldo_atualizado: novaQuantidade,
            alerta_estoque_minimo: disparoAlerta,
            mensagem_alerta: mensagemAlerta
        });

    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao registrar movimentação de estoque', details: err.message });
    }
});

servidor.get('/movimentacoes', async (request, reply) => {
    try {
        const query = `
            SELECT 
                m.id AS movimentacao_id,
                m.tipo,
                m.quantidade,
                m.data_operacao,
                p.id AS produto_id,
                p.nome AS produto_nome,
                p.quantidade_atual AS produto_saldo_atual,
                p.estoque_minimo,
                u.id AS usuario_id,
                u.nome AS operador_nome,
                u.email AS operador_email
            FROM movimentacoes m
            INNER JOIN produtos p ON m.produto_id = p.id
            INNER JOIN usuario u ON m.usuario_id = u.id
            ORDER BY m.data_operacao DESC;
        `;
        const result = await sql.query(query);
        return reply.status(200).send(result.rows);
    } catch (err) {
        return reply.status(500).send({ error: 'Erro ao buscar histórico de movimentações', details: err.message });
    }
});


servidor.listen({ port: 3000 })