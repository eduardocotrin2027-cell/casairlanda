// CasaIrlanda - Lógica de busca e relatório
const API_BASE = '/api/sales';

const buscaInput = document.getElementById('busca-input');
const buscaBtn = document.getElementById('busca-btn');
const secaoResultados = document.getElementById('resultados');
const termoBuscaEl = document.getElementById('termo-busca');
const cardsGrid = document.getElementById('cards-grid');
const contadorEl = document.getElementById('contador');
const ordenarSelect = document.getElementById('ordenar');
const limparBtn = document.getElementById('limpar-busca');
const comprarBtn = document.getElementById('comprar-relatorio');

// Hint chips preenchem o input
document.querySelectorAll('.hint-chip').forEach(chip => {
    chip.addEventListener('click', () => {
        buscaInput.value = chip.textContent;
        buscaInput.focus();
    });
});

buscaBtn.addEventListener('click', executarBusca);
buscaInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') executarBusca();
});
limparBtn.addEventListener('click', () => {
    secaoResultados.style.display = 'none';
    buscaInput.value = '';
    cardsGrid.innerHTML = '';
});
ordenarSelect.addEventListener('change', () => {
    // Re-aplica ordenação nos cards já renderizados (simples)
    // Em produção, re-faz a busca com parâmetro de ordenação
});

comprarBtn.addEventListener('click', () => {
    alert('Redirecionando para pagamento seguro... (MVP: integre Stripe/PayPal aqui)\n\nValor: €9,90 pagamento único');
});

async function executarBusca() {
    const termo = buscaInput.value.trim();
    if (!termo) {
        alert('Digite um endereço, cidade ou Eircode');
        return;
    }

    // Estado de carregamento
    buscaBtn.innerHTML = '<span class="carregando"></span> Buscando...';
    buscaBtn.disabled = true;
    cardsGrid.innerHTML = '';
    secaoResultados.style.display = 'block';
    termoBuscaEl.textContent = termo;

    try {
        const resultados = await buscarImoveis(termo);
        renderizarResultados(resultados, termo);
    } catch (erro) {
        console.error(erro);
        cardsGrid.innerHTML = `
            <div class="vazio">
                <h3>Erro ao buscar dados</h3>
                <p>Não foi possível consultar o registro de preços neste momento. Tente novamente em instantes.</p>
            </div>
        `;
    } finally {
        buscaBtn.innerHTML = 'Buscar preço';
        buscaBtn.disabled = false;
    }
}

async function buscarImoveis(termo) {
    // Tenta buscar com filtro no servidor (se o API suportar)
    const urls = [
        `${API_BASE}?search=${encodeURIComponent(termo)}`,
        `${API_BASE}?address=${encodeURIComponent(termo)}`,
        `${API_BASE}?eircode=${encodeURIComponent(termo)}`,
        `${API_BASE}?county=${encodeURIComponent(termo)}`,
        API_BASE // fallback: busca geral e filtra no cliente
    ];

    let dados = [];

    for (const url of urls) {
        try {
            const resposta = await fetch(url, {
                headers: { 'Accept': 'application/json' },
                mode: 'cors'
            });
            if (!resposta.ok) continue;
            const json = await resposta.json();
            const lista = json.data || json || [];
            if (lista.length > 0) {
                dados = lista;
                break;
            }
        } catch (e) {
            // Tenta próxima URL
            continue;
        }
    }

    // Se não encontrou com filtro de servidor, busca geral + filtro cliente
    if (dados.length === 0) {
        try {
            const resposta = await fetch(API_BASE, {
                headers: { 'Accept': 'application/json' },
                mode: 'cors'
            });
            if (resposta.ok) {
                const json = await resposta.json();
                dados = json.data || [];
            }
        } catch (e) {
            // Ignora, dados permanece vazio
        }
    }

    // Filtro no cliente por termo (endereço, condado, eircode, descrição)
    const t = termo.toLowerCase();
    const filtrados = dados.filter(item => {
        const texto = [
            item.address || '',
            item.county || '',
            item.eircode || '',
            item.description_of_property || '',
            item.description || ''
        ].join(' ').toLowerCase();
        return texto.includes(t);
    });

    return filtrados;
}

function renderizarResultados(resultados, termo) {
    contadorEl.textContent = `${resultados.length} resultado${resultados.length !== 1 ? 's' : ''} encontrado${resultados.length !== 1 ? 's' : ''}`;

    // Ordenação
    const ordem = ordenarSelect.value;
    const ordenados = [...resultados].sort((a, b) => {
        const pa = parseFloat(a.price_in_euros || a.price || 0);
        const pb = parseFloat(b.price_in_euros || b.price || 0);
        if (ordem === 'preco-desc') return pb - pa;
        if (ordem === 'preco-asc') return pa - pb;
        // data: mais recente primeiro
        const da = new Date(a.date_of_sale || a.transaction_date || 0);
        const db = new Date(b.date_of_sale || b.transaction_date || 0);
        return db - da;
    });

    cardsGrid.innerHTML = '';

    if (ordenados.length === 0) {
        cardsGrid.innerHTML = `
            <div class="vazio" style="grid-column: 1 / -1;">
                <h3>Nenhum imóvel encontrado</h3>
                <p>Não há vendas registradas para "${termo}" no Property Price Register.</p>
                <p>Tente outro endereço, condado ou Eircode.</p>
            </div>
        `;
        return;
    }

    ordenados.slice(0, 50).forEach(item => {
        const preco = parseFloat(item.price_in_euros || item.price || 0);
        const data = item.date_of_sale || item.transaction_date || '';
        const endereco = item.address || 'Endereço não informado';
        const eircode = item.eircode || item.postcode || '';
        const condado = item.county || '';
        const descricao = item.description_of_property || item.description || 'Imóvel residencial';

        const dataFormatada = data ? new Date(data).toLocaleDateString('pt-BR') : '';
        const precoFormatado = preco.toLocaleString('pt-BR', { style: 'currency', currency: 'EUR' });

        let tagClasse = 'preco-medio';
        if (preco >= 500000) tagClasse = 'preco-alto';
        else if (preco < 300000) tagClasse = 'preco-baixo';

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-preco">${precoFormatado}</div>
            <div class="card-data">${dataFormatada} ${condado ? '• ' + condado : ''}</div>
            <div class="card-endereco">${endereco}</div>
            ${eircode ? `<div class="card-eircode">${eircode}</div>` : ''}
            <div class="card-desc">${descricao}</div>
            <div class="card-tags">
                <span class="tag ${tagClasse}">${preco >= 500000 ? 'Alto valor' : preco < 300000 ? 'Baixo valor' : 'Valor médio'}</span>
            </div>
        `;
        cardsGrid.appendChild(card);
    });
}

// Busca por cep/eircode ao digitar Enter com foco
buscaInput.addEventListener('input', () => {
    // Auto-sugestão simples: limpa resultados antigos ao digitar novo termo
    if (buscaInput.value.trim().length === 0) {
        secaoResultados.style.display = 'none';
        cardsGrid.innerHTML = '';
    }
});
