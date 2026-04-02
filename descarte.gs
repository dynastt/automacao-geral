// ═══════════════════════════════════════════════════════════════
//  REGISTRA DESCARTE — Apps Script
//  Acumula todos os resultados do Auto Descarte Magalu
//  em uma aba fixa chamada "Descartes"
//  created by joao.gmarques
// ═══════════════════════════════════════════════════════════════

// ── Cores ──────────────────────────────────────────────────────
const COR_VERDE        = '#B7E1CD';
const COR_VERDE_TEXTO  = '#0B5E2D';
const COR_VERMELHO     = '#F4CCCC';
const COR_VERMELHO_TXT = '#7B1E1E';
const COR_HEADER_BG    = '#2D2D2D';
const COR_HEADER_TXT   = '#FFFFFF';
const COR_BORDA        = '#CCCCCC';

// ── Nome fixo da aba ───────────────────────────────────────────
const NOME_ABA = '[DESCARTE] HISTÓRICO';

// ── Colunas ────────────────────────────────────────────────────
const COLUNAS = [
  'PATRIMONIO - N/S',
  'ITEM',
  'STATUS',
  'ID SOLICITACAO',
  'DATA',
  'CD',
];

// ══════════════════════════════════════════════════════════════
//  doPost — recebe chamada do content.js
// ══════════════════════════════════════════════════════════════
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const itens = Array.isArray(payload) ? payload : [payload];

    const ss  = SpreadsheetApp.getActiveSpreadsheet();
    const aba = _pegarOuCriarAba(ss);

    itens.forEach(item => _registrarLinha(aba, item));
    _autoAjustarColunas(aba);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, linhas: itens.length }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, erro: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// ══════════════════════════════════════════════════════════════
//  doGet — teste via navegador
// ══════════════════════════════════════════════════════════════
function doGet() {
  return ContentService
    .createTextOutput('Registra Descarte ativo ✓')
    .setMimeType(ContentService.MimeType.TEXT);
}

// ══════════════════════════════════════════════════════════════
//  Pega a aba fixa "Descartes" — cria só na primeira vez
// ══════════════════════════════════════════════════════════════
function _pegarOuCriarAba(ss) {
  let aba = ss.getSheetByName(NOME_ABA);
  if (!aba) {
    aba = ss.insertSheet(NOME_ABA);
    _criarCabecalho(aba);
  }
  return aba;
}

// ══════════════════════════════════════════════════════════════
//  Cabeçalho estilizado (criado apenas uma vez)
// ══════════════════════════════════════════════════════════════
function _criarCabecalho(aba) {
  const nCols = COLUNAS.length;
  const headerRange = aba.getRange(1, 1, 1, nCols);

  COLUNAS.forEach((col, i) => aba.getRange(1, i + 1).setValue(col));

  headerRange.setBackground(COR_HEADER_BG);
  headerRange.setFontColor(COR_HEADER_TXT);
  headerRange.setFontWeight('bold');
  headerRange.setFontSize(11);
  headerRange.setHorizontalAlignment('center');
  headerRange.setVerticalAlignment('middle');
  headerRange.setBorder(true, true, true, true, true, true, COR_BORDA, SpreadsheetApp.BorderStyle.SOLID);

  aba.setFrozenRows(1);
  aba.setRowHeight(1, 32);
}

// ══════════════════════════════════════════════════════════════
//  Registra uma linha de resultado
//
//  Estrutura esperada do item enviado pelo content.js:
//  {
//    identificador : "SN123456" ou "PLACA007",
//    nomeItem      : "NOTEBOOK DELL",
//    status        : "DESCARTADO" | "NÃO ENCONTRADO" | "ERRO",
//    solicitacaoId : "99001",     (só existe se DESCARTADO)
//    timestamp     : "2026-03-27T14:32:00",
//    branch        : "38",
//  }
// ══════════════════════════════════════════════════════════════
function _registrarLinha(aba, item) {
  // Normaliza status: trim + uppercase para evitar problemas com espaços (FIX #2)
  let rawStatus = (item.status || 'ERRO').trim().toUpperCase();
  const status = rawStatus === 'ERRO' ? 'NÃO ENCONTRADO' : rawStatus;
  const ok     = status === 'DESCARTADO';

  // Formata data: dd/MM/yyyy (sem hora)
  let dataFormatada = '';
  try {
    const d = item.timestamp ? new Date(item.timestamp) : new Date();
    dataFormatada = Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  } catch (_) {
    const d = new Date();
    dataFormatada = ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
  }

  // Identificador: tenta várias possibilidades
  const identificador = item.identificador || item.serialNumber || item.plateNumber || item.serial || item.placa || '—';

  // Nome do item
  const nomeItem = item.nomeItem || item.itemName || item.description || '—';

  // ID Solicitação: null quando NÃO ENCONTRADO
  const solicitacaoId = ok ? (item.solicitacaoId || item.solId || '—') : null;

  // Branch: só o número, sem CD
  const branch = item.branch ? String(item.branch).replace(/^0+/, '') : '—';

  const linha = [
    identificador,
    nomeItem,
    status,
    solicitacaoId,
    dataFormatada,
    branch,
  ];

  const proxLinha = aba.getLastRow() + 1;
  const range     = aba.getRange(proxLinha, 1, 1, COLUNAS.length);

  range.setValues([linha]);
  range.setBackground(ok ? COR_VERDE : COR_VERMELHO);
  range.setFontColor(ok ? COR_VERDE_TEXTO : COR_VERMELHO_TXT);
  range.setFontSize(11);
  range.setVerticalAlignment('middle');
  range.setBorder(true, true, true, true, true, true, COR_BORDA, SpreadsheetApp.BorderStyle.SOLID);

  // Status em negrito e centralizado
  const statusCell = aba.getRange(proxLinha, 3);
  statusCell.setFontWeight('bold');
  statusCell.setHorizontalAlignment('center');

  aba.setRowHeight(proxLinha, 28);
}

// ══════════════════════════════════════════════════════════════
//  Ajusta largura das colunas (mínimo 120px)
// ══════════════════════════════════════════════════════════════
function _autoAjustarColunas(aba) {
  for (let i = 1; i <= COLUNAS.length; i++) {
    aba.autoResizeColumn(i);
    if (aba.getColumnWidth(i) < 150) aba.setColumnWidth(i, 150);
  }
}

// ══════════════════════════════════════════════════════════════
//  TESTE MANUAL — rode direto no Editor do Apps Script
// ══════════════════════════════════════════════════════════════
function testeManual() {
  const itensFake = [
    {
      identificador : 'SN-ABC12345',
      nomeItem      : 'NOTEBOOK DELL LATITUDE 5420',
      status        : 'DESCARTADO',
      solicitacaoId : '99001',
      timestamp     : new Date().toISOString(),
      branch        : '38',
    },
    {
      identificador : 'PLACA-007',
      nomeItem      : 'MONITOR LG 24"',
      status        : 'NÃO ENCONTRADO',
      solicitacaoId : '—',
      timestamp     : new Date().toISOString(),
      branch        : '38',
    },
    {
      identificador : 'SN-XYZ99999',
      nomeItem      : 'TECLADO MICROSOFT',
      status        : 'ERRO',
      solicitacaoId : '—',
      timestamp     : new Date().toISOString(),
      branch        : '38',
    },
  ];

  const ss  = SpreadsheetApp.getActiveSpreadsheet();
  const aba = _pegarOuCriarAba(ss);
  itensFake.forEach(item => _registrarLinha(aba, item));
  _autoAjustarColunas(aba);

  SpreadsheetApp.getUi().alert(`✅ ${itensFake.length} linhas adicionadas na aba "${NOME_ABA}"!`);
}