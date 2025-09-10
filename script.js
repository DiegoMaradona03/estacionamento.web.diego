const BASE_URL = 'https://estacionamento-api-diego.vercel.app';
const cardsContainer = document.getElementById('cardsContainer');

// -----------------
// Modais
function toggleMenu() {
  const menu = document.getElementById("menu");
  menu.style.display = menu.style.display === "flex" ? "none" : "flex";
}
function toggleMenuOff() { document.getElementById("menu").style.display = "none"; }

function openModalVeiculo() { document.getElementById("modalVeiculo").style.display = "flex"; toggleMenuOff(); }
function closeModalVeiculo() { document.getElementById("modalVeiculo").style.display = "none"; }

function openModalEditar() { document.getElementById("modalEditar").style.display = "flex"; toggleMenuOff(); }
function closeModalEditar() { document.getElementById("modalEditar").style.display = "none"; }

function openModalEstadia() { document.getElementById("modalEstadia").style.display = "flex"; toggleMenuOff(); }
function closeModalEstadia() { document.getElementById("modalEstadia").style.display = "none"; }

function openRelatorio() { 
  document.getElementById("modalRelatorio").style.display = "flex"; 
  toggleMenuOff(); 
  carregarRelatorio(); 
}
function closeRelatorio() { document.getElementById("modalRelatorio").style.display = "none"; }

// -----------------
// API Helper
async function api(path, options = {}) {
  const res = await fetch(BASE_URL + path, options);
  if (!res.ok) throw new Error(`${res.status} - ${await res.text()}`);
  if (res.status === 204) return null;
  return res.json();
}

// -----------------
// Veículos
async function loadVeiculos() {
  try {
    const veiculos = await api('/veiculos');
    renderVeiculos(veiculos || []);
  } catch (err) {
    console.error(err);
    cardsContainer.innerHTML = `<div class="card">Erro ao carregar veículos</div>`;
  }
}

function renderVeiculos(veiculos) {
  if (!veiculos || veiculos.length === 0) {
    cardsContainer.innerHTML = '<div class="card">Nenhum veículo cadastrado</div>';
    return;
  }
  cardsContainer.innerHTML = veiculos.map(v => {
    const ultEst = v.estadias && v.estadias.length ? v.estadias[v.estadias.length - 1] : null;
    const entrada = ultEst ? new Date(ultEst.entrada).toLocaleString() : '-';
    const saida = ultEst && ultEst.saida ? new Date(ultEst.saida).toLocaleString() : '-';
    return `
      <div class="card" id="card-${v.placa}">
        <strong>${v.placa}</strong> — ${v.tipo} <br>
        ${v.marca || ''} ${v.modelo || ''} — ${v.cor || ''} <br>
        Proprietário: ${v.proprietario || '-'} <br>
        Telefone: ${v.telefone || '-'} <br>
        Última estadia: entrada ${entrada} — saída ${saida} <br><br>
        <div class="card-buttons">
          <div class="top-buttons">
            <button onclick="abrirEditar('${v.placa}')">Editar</button>
            <button onclick="removerVeiculo('${v.placa}')">Excluir</button>
          </div>
          <div class="bottom-buttons">
            <button onclick="abrirEstadia('${v.placa}')">Iniciar Estadia</button>
            <button onclick="encerrarEstadiaModal('${v.placa}')">Encerrar Estadia</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function abrirEditar(placa) {
  try {
    const v = await api(`/veiculos/${placa}`);
    if (!v) return alert('Veículo não encontrado');
    document.getElementById('e_placa').value = v.placa;
    document.getElementById('e_proprietario').value = v.proprietario || '';
    document.getElementById('e_modelo').value = v.modelo || '';
    document.getElementById('e_marca').value = v.marca || '';
    document.getElementById('e_cor').value = v.cor || '';
    document.getElementById('e_ano').value = v.ano || '';
    document.getElementById('e_telefone').value = v.telefone || '';
    openModalEditar();
  } catch (err) { console.error(err); alert('Erro ao buscar veículo'); }
}

async function removerVeiculo(placa) {
  if (!confirm('Confirma exclusão do veículo ' + placa + '?')) return;
  try {
    await api(`/veiculos/${placa}`, { method: 'DELETE' });
    alert('Veículo removido');
    loadVeiculos();
  } catch (err) { console.error(err); alert('Erro ao remover veículo: ' + err.message); }
}

// -----------------
// Estadia
function abrirEstadia(placa) {
  document.getElementById('s_placa').value = placa || '';
  openModalEstadia();
}

async function encerrarEstadiaModal(placa) {
  if (!confirm(`Encerrar última estadia do veículo ${placa}?`)) return;
  try {
    const estadias = await api(`/estadias/${placa}`);
    if (!estadias || estadias.length === 0) return alert('Nenhuma estadia encontrada');
    const aberta = estadias.reverse().find(e => !e.saida);
    if (!aberta) return alert('Não há estadia em aberto');
    
    const now = new Date().toISOString();
    const entrada = new Date(aberta.entrada);
    const horas = Math.max(1, Math.ceil((Date.now() - entrada.getTime()) / 3600000));
    const valorTotal = horas * (aberta.valorHora || 0);
    
    await api(`/estadias/${aberta.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ saida: now, valorTotal })
    });
    alert(`Estadia encerrada. Horas cobradas: ${horas} — Total: R$ ${valorTotal.toFixed(2)}`);
    loadVeiculos();
  } catch (err) { console.error(err); alert('Erro ao encerrar estadia: ' + err.message); }
}

// -----------------
// Relatório
async function carregarRelatorio() {
  try {
    const estadias = await api('/estadias');
    const lista = document.getElementById('relatorioLista');
    if (!estadias || estadias.length === 0) {
      lista.innerHTML = `<tr><td colspan="5">Nenhuma estadia registrada.</td></tr>`;
      return;
    }

    lista.innerHTML = estadias.map(e => {
      const entrada = new Date(e.entrada).toLocaleString();
      const saida = e.saida ? new Date(e.saida).toLocaleString() : 'Em andamento';
      
      const valorTotal = e.valorTotal !== null
        ? e.valorTotal.toFixed(2)
        : (!e.saida && e.valorHora)
          ? (Math.ceil((Date.now() - new Date(e.entrada).getTime()) / 3600000) * e.valorHora).toFixed(2)
          : '-';

      return `
        <tr>
          <td>${e.placa}</td>
          <td>${entrada}</td>
          <td>${saida}</td>
          <td>R$ ${e.valorHora.toFixed(2)}</td>
          <td>R$ ${valorTotal}</td>
        </tr>
      `;
    }).join('');

  } catch (err) { console.error(err); alert("Erro ao carregar relatório: " + err.message); }
}

// -----------------
// Formulários
document.getElementById('formNovoVeiculo').addEventListener('submit', async e => {
  e.preventDefault();
  const data = {
    placa: document.getElementById('v_placa').value.trim(),
    tipo: document.getElementById('v_tipo').value,
    proprietario: document.getElementById('v_proprietario').value || null,
    modelo: document.getElementById('v_modelo').value || null,
    marca: document.getElementById('v_marca').value || null,
    cor: document.getElementById('v_cor').value || null,
    ano: parseInt(document.getElementById('v_ano').value) || null,
    telefone: document.getElementById('v_telefone').value || null
  };
  try {
    await api('/veiculos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    alert('Veículo cadastrado'); 
    closeModalVeiculo(); 
    e.target.reset(); 
    loadVeiculos();
  } catch (err) { console.error(err); alert('Erro ao cadastrar veículo: ' + err.message); }
});

document.getElementById('formEditarVeiculo').addEventListener('submit', async e => {
  e.preventDefault();
  const placa = document.getElementById('e_placa').value;
  const data = {
    proprietario: document.getElementById('e_proprietario').value || null,
    modelo: document.getElementById('e_modelo').value || null,
    marca: document.getElementById('e_marca').value || null,
    cor: document.getElementById('e_cor').value || null,
    ano: parseInt(document.getElementById('e_ano').value) || null,
    telefone: document.getElementById('e_telefone').value || null
  };
  try {
    await api(`/veiculos/${placa}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    alert('Veículo atualizado'); 
    closeModalEditar(); 
    loadVeiculos();
  } catch (err) { console.error(err); alert('Erro ao atualizar veículo: ' + err.message); }
});

document.getElementById('formNovaEstadia').addEventListener('submit', async e => {
  e.preventDefault();
  const placa = document.getElementById('s_placa').value.trim();
  const valorHora = parseFloat(document.getElementById('s_valorHora').value) || 0;
  const body = { placa, valorHora, entrada: new Date().toISOString(), saida: null, valorTotal: null };
  try {
    await api('/estadias', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    alert('Estadia iniciada'); 
    closeModalEstadia(); 
    loadVeiculos();
  } catch (err) { console.error(err); alert('Erro ao criar estadia: ' + err.message); }
});

// -----------------
// Inicial
loadVeiculos();