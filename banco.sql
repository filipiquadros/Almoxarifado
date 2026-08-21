DROP TABLE IF EXISTS movimentacoes;
DROP TABLE IF EXISTS produtos;
DROP TABLE IF EXISTS usuario;


CREATE TABLE IF NOT EXISTS usuario (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    senha VARCHAR(255) NOT NULL,
    tipo VARCHAR(50) NOT NULL DEFAULT 'almoxarife'
);

CREATE TABLE IF NOT EXISTS produtos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    descricao TEXT,
    tamanho VARCHAR(50),
    peso NUMERIC(10, 2), 
    caracteristicas_material TEXT, 
    quantidade_atual INT NOT NULL DEFAULT 0 CHECK (quantidade_atual >= 0),
    estoque_minimo INT NOT NULL DEFAULT 0 CHECK (estoque_minimo >= 0),
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS movimentacoes (
    id SERIAL PRIMARY KEY,
    produto_id INT NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
    usuario_id INT NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('entrada', 'saida')),
    quantidade INT NOT NULL CHECK (quantidade > 0),
    data_operacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


INSERT INTO usuario (nome, email, senha, tipo) VALUES
('Kayson Caetano', 'kayson@example.com', '1234', 'almoxarife'),
('GamesEdu', 'edu@example.com', 'Olha_que_geometria', 'almoxarife')
ON CONFLICT (email) DO NOTHING;

INSERT INTO produtos (nome, descricao, tamanho, peso, caracteristicas_material, quantidade_atual, estoque_minimo) VALUES
('Chave de Fenda Isolada 1000V', 'Chave para trabalhos elétricos de alta tensão', '15cm', 0.25, 'Cabo isolado VDE em borracha, ponta fenda imantada, haste de aço cromo-vanádio', 15, 5),
('Alicate Universal 8"', 'Alicate para corte, aperto e preensão de fios', '20cm', 0.40, 'Cabo isolado 1000V, cabeça polida reforçada em aço forjado', 6, 10),
('Martelo de Pena', 'Martelo para trabalhos de usinagem e mecânica', '30cm', 0.60, 'Cabo de madeira nobre, cabeça em aço carbono temperado', 20, 3)
ON CONFLICT DO NOTHING;