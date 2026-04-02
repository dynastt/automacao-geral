// ============================================
// ENVIO DE E-MAILS POR FILIAL — v2.7
// ============================================
// Mudanças v2.7:
// + emojis removidos do subject (causavam caracteres estranhos no título)
// + sucessoMsg reescrito: "3 filiais atendidas" em vez de "3/5 ok"
// ============================================

const MODO_TESTE = false;
const EMAIL_TESTE = "joao.marques@magazineluiza.com.br";
const EMAIL_RESPONSAVEL = "joao.marques@magazineluiza.com.br";

const LOGO_FILE_ID = "1f0lnYAyX6qE_QByoomqo1Z1lqyhxV33Q";
const NOREPLY_EMAIL = "nao-responda@magazineluiza.com.br";

// Emails de relatório por CD de origem
// CD991: deixar vazio e preencher depois
const EMAILS_RELATORIO_CD991 = [
  "joao.marques@magazineluiza.com.br",
  "maicon.rodrigues@magazineluiza.com.br",
  "gearles.francisco@magazineluiza.com.br"
];

// CD38: lista fixa de destinatários
const EMAILS_RELATORIO_CD38 = [
  "joao.marques@magazineluiza.com.br",
  "ricardo.muriggi@magazineluiza.com.br",
  "paulo.cesarsilva@magazineluiza.com.br"
];

const PDF_TUTORIAL_ID = "1_v6PqMLF_upapvqT1IDpaM8igr6Glo0D";
const PDF_NOME_ARQUIVO = "Tutorial - Aceite de Recebimento.pdf";

// ============================================
// TRACKING — Google Sheets ("BOT - Confirmacoes")
// ============================================

const TRACKING_SS_ID = '1dU7RmpAyj1NXCypjn-mC203if66ct2dRdqVZFB2mM4I';
const TRACKING_SHEET_NAME = '[EMAIL] STATUS';

function getTrackingSheet() {
  var ss = SpreadsheetApp.openById(TRACKING_SS_ID);
  var sheet = ss.getSheetByName(TRACKING_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(TRACKING_SHEET_NAME);
    // v2.5: adicionada coluna "CD Origem" entre "Carga" e "Filial"
    var hRange = sheet.getRange(1, 1, 1, 7);
    hRange.setValues([['Carga','CD Origem','Filial','Destinatarios','Enviado em','Status','Aberto em']]);
    hRange.setBackground('#0066cc').setFontColor('#ffffff').setFontWeight('bold').setFontSize(11);
    sheet.setFrozenRows(1);
    // Define largura das colunas individualmente
    for (var i = 1; i <= 7; i++) {
      sheet.setColumnWidth(i, 160);
    }
  } else {
    // Verifica se a aba tem cabeçalho
    var lastCol = sheet.getLastColumn();
    if (lastCol < 1) {
      // Aba vazia, cria cabeçalho
      var hRange = sheet.getRange(1, 1, 1, 7);
      hRange.setValues([['Carga','CD Origem','Filial','Destinatarios','Enviado em','Status','Aberto em']]);
      hRange.setBackground('#0066cc').setFontColor('#ffffff').setFontWeight('bold').setFontSize(11);
      sheet.setFrozenRows(1);
      for (var i = 1; i <= 7; i++) {
        sheet.setColumnWidth(i, 160);
      }
    } else {
      // Migração: se a planilha já existe mas ainda não tem a coluna "CD Origem",
      // verifica pelo cabeçalho e insere se necessário
      var header = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
      if (header[1] !== 'CD Origem') {
        sheet.insertColumnAfter(1);
        sheet.getRange(1, 2).setValue('CD Origem')
          .setBackground('#0066cc').setFontColor('#ffffff').setFontWeight('bold').setFontSize(11);
        sheet.setColumnWidth(2, 160);
      }
    }
  }
  return sheet;
}

// v2.5: recebe cdOrigem e registra na coluna 2
function logEmailEnviado(carga, filial, emails, cdOrigem) {
  try {
    console.log('logEmailEnviado chamado - carga: ' + carga + ', filial: ' + filial + ', cdOrigem: ' + cdOrigem);
    var sheet = getTrackingSheet();
    console.log('Sheet obtida: ' + (sheet ? 'OK' : 'NULL'));
    var agora = Utilities.formatDate(new Date(), "America/Sao_Paulo", "dd/MM/yyyy HH:mm:ss");
    var cd = cdOrigem || 'N/A';
    sheet.appendRow([String(carga), cd, String(filial), emails.join(', '), agora, 'ENVIADO', '']);
    var last = sheet.getLastRow();
    sheet.getRange(last, 6).setBackground('#fef9c3').setFontColor('#854d0e').setFontWeight('bold');
    console.log('Linha adicionada com sucesso');
  } catch(e) {
    console.log('Erro tracking envio: ' + e.message);
    console.log('Stack: ' + e.stack);
  }
}

function logAberturaEmail(carga, filial) {
  try {
    var sheet = getTrackingSheet();
    var last = sheet.getLastRow();
    if (last <= 1) return;
    var dados = sheet.getRange(2, 1, last - 1, 7).getValues();
    var agora = Utilities.formatDate(new Date(), "America/Sao_Paulo", "dd/MM/yyyy HH:mm:ss");
    for (var i = dados.length - 1; i >= 0; i--) {
      // Carga está na col 0, Filial na col 2, Status na col 5 (índice base 0)
      if (String(dados[i][0]) === String(carga) && String(dados[i][2]) === String(filial) && dados[i][5] !== 'ABERTO') {
        var row = i + 2;
        sheet.getRange(row, 6).setValue('ABERTO').setBackground('#dcfce7').setFontColor('#166534').setFontWeight('bold');
        sheet.getRange(row, 7).setValue(agora);
        break;
      }
    }
  } catch(e) { console.log('Erro tracking abertura: ' + e.message); }
}

// ============================================
// v2.5: checkEnviadas — consultada pelo content.js ao carregar as cargas
// Recebe lista de IDs de carga e CD, retorna quais já foram enviadas
// ============================================
function checkEnviadas(cargas, cd) {
  try {
    var sheet = getTrackingSheet();
    var last = sheet.getLastRow();
    if (last <= 1) return resposta({ ok: true, enviadas: [] });

    var dados = sheet.getRange(2, 1, last - 1, 2).getValues();
    // col 0 = Carga, col 1 = CD Origem
    var enviadas = [];
    var cargasArr = String(cargas).split(',').map(function(c){ return c.trim(); });
    var cdFiltro = cd ? String(cd).trim() : null;

    for (var i = 0; i < dados.length; i++) {
      var cargaCell = String(dados[i][0]).trim();
      var cdCell = String(dados[i][1]).trim();
      if (cargasArr.indexOf(cargaCell) !== -1) {
        // Se vier CD, filtra por ele; senão, aceita qualquer
        if (!cdFiltro || cdCell === cdFiltro) {
          if (enviadas.indexOf(cargaCell) === -1) enviadas.push(cargaCell);
        }
      }
    }
    return resposta({ ok: true, enviadas: enviadas });
  } catch(e) {
    return resposta({ ok: false, enviadas: [], erro: e.message });
  }
}

// ============================================
// PDF / LOGO
// ============================================

function obterPdfAnexo() {
  try {
    var arquivo = DriveApp.getFileById(PDF_TUTORIAL_ID);
    return arquivo.getBlob().setName(PDF_NOME_ARQUIVO);
  } catch (err) {
    console.log("PDF nao encontrado: " + err.message);
    return null;
  }
}

function obterLogoBlob() {
  try {
    return DriveApp.getFileById(LOGO_FILE_ID).getBlob();
  } catch (err) {
    console.log("Logo nao encontrada: " + err.message);
    return null;
  }
}

// ============================================
// HELPERS
// ============================================

function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  var partes = email.split('@');
  if (partes.length !== 2) return false;
  if (!partes[0] || !partes[1]) return false;
  if (!partes[1].includes('.')) return false;
  if (email.includes(' ') || email.includes('<') || email.includes('>')) return false;
  return true;
}

function sanitizarTexto(texto) {
  if (!texto) return '';
  var mapa = {
    '📦': '&#128230;','⚠️': '&#9888;','📎': '&#128206;','📮': '&#128238;',
    '📊': '&#128202;','✅': '&#9989;','❌': '&#10060;','📧': '&#128231;','🚚': '&#128666;'
  };
  for (var emoji in mapa) texto = texto.split(emoji).join(mapa[emoji]);
  return texto;
}

function padFilial(filial) {
  var num = String(filial).replace(/\D/g, '').replace(/^0+/, '');
  if (num === '') return '000';
  var n = parseInt(num, 10);
  if (n < 10)  return '00' + n;
  if (n < 100) return '0' + n;
  return String(n);
}

function gerarEmailsFilial(filial) {
  var padded = padFilial(filial);
  return {
    gerente:        'gerente' + padded + '@magazineluiza.com.br',
    lidercomercial: 'lidercomercial' + padded + '@magazineluiza.com.br',
    estoquista:     'estoquista' + padded + '@magazineluiza.com.br'
  };
}

// ============================================
// TEMPLATE — EMAIL PARA FILIAL v2.5
// ============================================

function montarEmailFilial(filialPadded, carga, freteLabel, dataFormatada, rastreio, itens, scriptUrl) {

  var pixelHtml = '';
  if (scriptUrl) {
    var normPx = String(filialPadded).replace(/\D/g,'').replace(/^0+/,'') || '0';
    pixelHtml = '<img src="' + scriptUrl + '?acao=pixel&carga=' + encodeURIComponent(carga) + '&filial=' + encodeURIComponent(normPx) + '" width="1" height="1" style="display:none;width:1px;height:1px;border:0;overflow:hidden;" alt="">';
  }

  var tabelaItens = '';
  if (itens && itens.length > 0) {
    var linhasItens = '';
    for (var i = 0; i < itens.length; i++) {
      var bgItem = i % 2 === 0 ? '#fafbfc' : '#ffffff';
      linhasItens +=
        '<tr style="background:' + bgItem + ';">' +
          '<td style="padding:11px 16px;font-size:14px;color:#1a1a2e;border-bottom:1px solid #eef1f6;">' + itens[i].produto + '</td>' +
          '<td style="padding:11px 16px;font-size:14px;color:#1a1a2e;font-weight:700;text-align:center;border-bottom:1px solid #eef1f6;">' + itens[i].qtd + '</td>' +
        '</tr>';
    }
    tabelaItens =
      '<tr><td style="padding:0 32px 20px 32px;">' +
        '<p style="margin:0 0 10px 0;font-size:13px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:0.6px;">Produtos enviados</p>' +
        '<table width="100%" cellpadding="0" cellspacing="0" style="border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;">' +
          '<thead><tr style="background:linear-gradient(135deg,#0066cc,#0052a3);">' +
            '<th style="padding:10px 16px;color:#fff;font-size:11px;text-transform:uppercase;letter-spacing:0.8px;text-align:left;font-weight:600;">Produto</th>' +
            '<th style="padding:10px 16px;color:#fff;font-size:11px;text-transform:uppercase;letter-spacing:0.8px;text-align:center;font-weight:600;">Qtd</th>' +
          '</tr></thead>' +
          '<tbody>' + linhasItens + '</tbody>' +
        '</table>' +
      '</td></tr>';
  }

  var blocoRastreio = '';
  if (rastreio) {
    blocoRastreio =
      '<tr><td style="padding:0 32px 20px 32px;">' +
        '<table width="100%" cellpadding="0" cellspacing="0" style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;overflow:hidden;">' +
          '<tr><td style="padding:16px 20px;">' +
            '<table width="100%" cellpadding="0" cellspacing="0"><tr>' +
              '<td style="width:36px;vertical-align:middle;font-size:22px;">&#128238;</td>' +
              '<td>' +
                '<p style="margin:0 0 3px 0;font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:#92400e;font-weight:600;">Codigo de Rastreio (Correios)</p>' +
                '<p style="margin:0;font-size:17px;font-family:\'Courier New\',monospace;color:#78350f;font-weight:700;letter-spacing:1px;">' + rastreio + '</p>' +
              '</td>' +
            '</tr></table>' +
          '</td></tr>' +
        '</table>' +
      '</td></tr>';
  }

  var blocoAceite =
    '<tr><td style="padding:0 32px 24px 32px;">' +
      '<table width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#fefce8,#fef9c3);border:2px solid #facc15;border-radius:10px;overflow:hidden;">' +
        '<tr><td style="padding:18px 20px;">' +
          '<table width="100%" cellpadding="0" cellspacing="0"><tr>' +
            '<td style="width:36px;vertical-align:top;font-size:22px;padding-top:2px;">&#9888;</td>' +
            '<td>' +
              '<p style="margin:0 0 6px 0;font-size:14px;font-weight:700;color:#854d0e;">Ação Necessária: Aceite de Recebimento</p>' +
              '<p style="margin:0;font-size:14px;color:#713f12;line-height:1.6;">Ao receber os produtos, é <strong>obrigatório</strong> realizar o aceite de recebimento na plataforma do <strong>Gestão de Ativos</strong>.</p>' +
              '<p style="margin:10px 0 0 0;font-size:13px;color:#92400e;">&#128206; Em anexo você irá encontrar o <strong>tutorial completo</strong> com o passo a passo para realizar o aceite;</p>' +
            '</td>' +
          '</tr></table>' +
        '</td></tr>' +
      '</table>' +
    '</td></tr>';

  var barraRainbow = '<tr><td style="height:5px;background:linear-gradient(90deg,#ff3b30 0%,#ff9500 20%,#ffcc00 40%,#34c759 60%,#007aff 80%,#af52de 100%);font-size:0;line-height:0;">&nbsp;</td></tr>';

  return '<!DOCTYPE html><html><head><meta charset="UTF-8"></head>' +
    '<body style="margin:0;padding:0;background:#f0f2f5;font-family:\'Segoe UI\',Helvetica,Arial,sans-serif;">' +
    pixelHtml +
    '<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f2f5;padding:28px 16px;"><tr><td align="center">' +
    '<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 3px 16px rgba(0,0,0,0.09);">' +
    barraRainbow +
    '<tr><td style="background:linear-gradient(135deg,#0077e6 0%,#004999 100%);padding:24px 32px 22px 32px;">' +
      '<table width="100%" cellpadding="0" cellspacing="0"><tr>' +
        '<td>' +
          '<img src="cid:logo_magalu" alt="Magalu" width="280" height="auto" style="display:block;margin:0 0 14px 0;border:0;filter:brightness(0) invert(1);">' +
          '<h1 style="margin:0 0 6px 0;color:#ffffff;font-size:22px;font-weight:700;">&#128230; Nova carga a caminho!</h1>' +
          '<p style="margin:0;color:rgba(255,255,255,0.85);font-size:14px;">Uma carga do <strong>CD38</strong> foi enviada para a sua filial.</p>' +
        '</td>' +
      '</tr></table>' +
    '</td></tr>' +
    '<tr><td style="padding:28px 32px 20px 32px;">' +
      '<p style="margin:0 0 14px 0;font-size:16px;font-weight:700;color:#1a1a2e;">Ol\u00e1, equipe da Filial ' + filialPadded + '!</p>' +
      '<p style="margin:0;font-size:14px;color:#475569;line-height:1.7;">Uma carga saiu do <strong style="color:#1a1a2e;">CD38</strong> com destino \u00e0 sua filial pelo m\u00e9todo <strong style="color:#1a1a2e;">' + freteLabel + '</strong>. Abaixo voc\u00ea encontra as informa\u00e7\u00f5es sobre os produtos enviados' + (rastreio ? ', o c\u00f3digo de rastreio' : '') + ' e as instru\u00e7\u00f5es de recebimento.</p>' +
    '</td></tr>' +
    blocoRastreio +
    tabelaItens +
    blocoAceite +
    '<tr><td style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;">' +
      '<p style="margin:0 0 4px 0;font-size:12px;font-weight:600;color:#64748b;text-align:center;">&#9888; Esta é uma mensagem automática \u2014 por favor, não responda este e-mail.</p>' +
      '<p style="margin:0;font-size:11px;color:#94a3b8;text-align:center;">Em caso de duvidas, entre em contato diretamente com a equipe responsavel.</p>' +
    '</td></tr>' +
    '</table></td></tr></table></body></html>';
}

// ============================================
// TEMPLATE — EMAIL DE RELATÓRIO v2.5
// ============================================

function montarEmailRelatorio(carga, freteLabel, dataFormatada, resultados, cdOrigem) {
  var totalOk = 0, totalErro = 0, totalParcial = 0, linhas = '';
  for (var i = 0; i < resultados.length; i++) {
    var r = resultados[i];
    var status = r.status;
    var isOk = status === 'ok';
    var isParcial = status === 'parcial';
    var isErro = status === 'erro';

    if (isOk) totalOk++;
    else if (isErro) totalErro++;
    else if (isParcial) totalParcial++;

    var bgLinha;
    var statusBadge;
    if (isOk) {
      bgLinha = i % 2 === 0 ? '#f8fafc' : '#ffffff';
      statusBadge = '<span style="display:inline-block;background:#dcfce7;color:#166534;font-size:11px;font-weight:700;padding:4px 10px;border-radius:20px;">ENVIADO</span>';
    } else if (isParcial) {
      bgLinha = '#fffbeb';
      statusBadge = '<span style="display:inline-block;background:#fef3c7;color:#92400e;font-size:11px;font-weight:700;padding:4px 10px;border-radius:20px;">PARCIAL</span>';
    } else {
      bgLinha = '#fef2f2';
      statusBadge = '<span style="display:inline-block;background:#fee2e2;color:#991b1b;font-size:11px;font-weight:700;padding:4px 10px;border-radius:20px;">ERRO</span>';
    }

    var itensTexto = '';
    if (r.itens && r.itens.length > 0) {
      var parts = [];
      for (var j = 0; j < r.itens.length; j++) parts.push(r.itens[j].qtd + 'x ' + r.itens[j].produto);
      itensTexto = '<span style="font-size:12px;color:#475569;">' + parts.join('<br>') + '</span>';
    } else { itensTexto = '<span style="font-size:12px;color:#cbd5e1;">\u2014</span>'; }

    var destinoTexto;
    if (isOk) {
      destinoTexto = '<span style="font-size:11px;color:#475569;word-break:break-all;">' + (r.emails||[]).join('<br>') + '</span>';
    } else if (isParcial) {
      var enviados = r.emails||[];
      var falhas = r.emailsFalha||[];
      var texto = '<span style="font-size:11px;color:#16a34a;">Enviados: ' + enviados.length + '<br></span>';
      texto += '<span style="font-size:11px;color:#dc2626;">Falhas: ' + falhas.length + '</span>';
      destinoTexto = texto;
    } else {
      destinoTexto = '<span style="font-size:11px;color:#dc2626;font-weight:600;">' + r.erro + '</span>';
    }

    var rastreioTexto = r.rastreio ? '<br><span style="font-size:10px;color:#78350f;font-family:\'Courier New\',monospace;background:#fef3c7;padding:2px 6px;border-radius:4px;">&#128238; ' + r.rastreio + '</span>' : '';
    linhas += '<tr style="background:' + bgLinha + ';">' +
      '<td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;"><strong style="font-size:13px;color:#1e293b;">' + r.filial + '</strong>' + rastreioTexto + '</td>' +
      '<td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;">' + itensTexto + '</td>' +
      '<td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;">' + destinoTexto + '</td>' +
      '<td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;text-align:center;">' + statusBadge + '</td>' +
    '</tr>';
  }

  var totalComSucesso = totalOk + totalParcial;
  var taxa = resultados.length > 0 ? Math.round((totalComSucesso / resultados.length) * 100) : 0;
  var barraRainbow = '<tr><td style="height:5px;background:linear-gradient(90deg,#ff3b30 0%,#ff9500 20%,#ffcc00 40%,#34c759 60%,#007aff 80%,#af52de 100%);font-size:0;line-height:0;">&nbsp;</td></tr>';

  return '<!DOCTYPE html><html><head><meta charset="UTF-8"></head>' +
    '<body style="margin:0;padding:0;background:#f0f2f5;font-family:\'Segoe UI\',Helvetica,Arial,sans-serif;">' +
    '<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f2f5;padding:20px 16px;"><tr><td align="center">' +
    '<table width="700" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">' +
    barraRainbow +
    '<tr><td style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);padding:20px 24px;">' +
      '<table width="100%" cellpadding="0" cellspacing="0"><tr>' +
        '<td>' +
          // FIX v2.5: logo no relatório usava MailApp sem inlineImages → agora passa logo_relatorio via GmailApp igual ao e-mail de filial
          '<img src="cid:logo_magalu" alt="Magalu" width="240" height="auto" style="display:block;margin:0 0 12px 0;border:0;filter:brightness(0) invert(1);">' +
          '<p style="margin:0 0 4px 0;font-size:10px;text-transform:uppercase;letter-spacing:2.5px;color:#64748b;font-weight:600;">&#128202; Relatório de Envio</p>' +
          '<h1 style="margin:0;color:#ffffff;font-size:20px;font-weight:700;">Carga #' + carga + '</h1>' +
          '<p style="margin:4px 0 0 0;font-size:13px;color:#94a3b8;">' + freteLabel + ' &nbsp;&middot;&nbsp; <span style="color:#64748b;">' + (cdOrigem || 'N/A') + '</span></p>' +
        '</td>' +
        '<td style="width:44px;text-align:right;vertical-align:bottom;"><div style="width:38px;height:38px;background:rgba(255,255,255,0.08);border-radius:10px;display:inline-block;text-align:center;line-height:38px;font-size:20px;">&#128202;</div></td>' +
      '</tr></table>' +
    '</td></tr>' +
    '<tr><td><table width="100%" cellpadding="0" cellspacing="0"><tr>' +
      '<td width="25%" style="padding:12px;text-align:center;border-bottom:2px solid #e2e8f0;border-right:1px solid #e2e8f0;"><p style="margin:0;font-size:22px;font-weight:800;color:#1e293b;">' + resultados.length + '</p><p style="margin:2px 0 0 0;font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#64748b;font-weight:600;">Total</p></td>' +
      '<td width="25%" style="padding:12px;text-align:center;border-bottom:2px solid #e2e8f0;border-right:1px solid #e2e8f0;"><p style="margin:0;font-size:22px;font-weight:800;color:#16a34a;">' + totalOk + '</p><p style="margin:2px 0 0 0;font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#64748b;font-weight:600;">Enviados</p></td>' +
      '<td width="25%" style="padding:12px;text-align:center;border-bottom:2px solid #e2e8f0;border-right:1px solid #e2e8f0;"><p style="margin:0;font-size:22px;font-weight:800;color:#f59e0b;">' + totalParcial + '</p><p style="margin:2px 0 0 0;font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#64748b;font-weight:600;">Parcial</p></td>' +
      '<td width="25%" style="padding:12px;text-align:center;border-bottom:2px solid #e2e8f0;"><p style="margin:0;font-size:22px;font-weight:800;color:' + (totalErro > 0 ? '#dc2626' : '#94a3b8') + ';">' + totalErro + '</p><p style="margin:2px 0 0 0;font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#64748b;font-weight:600;">Com Erro</p></td>' +
    '</tr></table></td></tr>' +
    '<tr><td style="padding:12px 24px 6px 24px;">' +
      '<p style="margin:0 0 5px 0;font-size:11px;color:#64748b;font-weight:600;">Taxa de Sucesso: <strong style="color:' + (taxa===100?'#16a34a':'#f59e0b') + ';">' + taxa + '%</strong></p>' +
      '<div style="background:#e2e8f0;border-radius:4px;height:6px;overflow:hidden;"><div style="background:' + (taxa===100?'linear-gradient(90deg,#22c55e,#16a34a)':'linear-gradient(90deg,#f59e0b,#eab308)') + ';height:100%;width:' + taxa + '%;border-radius:4px;"></div></div>' +
    '</td></tr>' +
    '<tr><td style="padding:8px 24px 20px 24px;">' +
      '<table width="100%" cellpadding="0" cellspacing="0" style="border-radius:8px;overflow:hidden;border:1px solid #e2e8f0;">' +
        '<thead><tr style="background:#1e293b;">' +
          '<th style="padding:8px 12px;color:#e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.8px;text-align:left;font-weight:600;">Filial</th>' +
          '<th style="padding:8px 12px;color:#e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.8px;text-align:left;font-weight:600;">Itens</th>' +
          '<th style="padding:8px 12px;color:#e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.8px;text-align:left;font-weight:600;">Enviado para</th>' +
          '<th style="padding:8px 12px;color:#e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.8px;text-align:center;font-weight:600;">Status</th>' +
        '</tr></thead>' +
        '<tbody>' + linhas + '</tbody>' +
      '</table>' +
    '</td></tr>' +
    '<tr><td style="background:#f8fafc;padding:14px 24px;border-top:1px solid #e2e8f0;">' +
      '<p style="margin:0 0 3px 0;font-size:11px;color:#64748b;text-align:center;font-weight:600;">Relat\u00f3rio gerado automaticamente em ' + Utilities.formatDate(new Date(), "America/Sao_Paulo", "dd/MM/yyyy 'às' HH:mm") + '</p>' +
      '<p style="margin:0;font-size:11px;color:#94a3b8;text-align:center;">Magazine Luiza \u2014 Gest\u00e3o de Ativos &nbsp;|&nbsp; <span style="color:#cbd5e1;">Uso interno</span></p>' +
    '</td></tr>' +
    '</table></td></tr></table></body></html>';
}

// ============================================
// ENVIO PRINCIPAL
// ============================================

function enviarEmailsParaFiliais(dados) {
  var filiais        = dados.filiais || [];
  var carga          = dados.carga || "";
  var freightType    = dados.freightType || "DEDICATED";
  var departureDate  = dados.departureDate || "";
  var rastreios      = dados.rastreios || {};
  var itensPorFilial = dados.itensPorFilial || {};
  var cdOrigem       = dados.cd || 'N/A'; // v2.5: recebe CD do content.js

  var dataFormatada = departureDate || "Data nao informada";
  try { dataFormatada = Utilities.formatDate(new Date(departureDate), "America/Sao_Paulo", "dd/MM/yyyy 'às' HH:mm"); } catch(e) {}

  var freteLabel = freightType === "CORREIOS" ? "Correios" : freightType === "ABA" ? "ABA" : "Dedicado";
  var resultados = [];
  var pdfAnexo = obterPdfAnexo();
  var logoBlob = obterLogoBlob();
  var scriptUrl = '';
  try { scriptUrl = ScriptApp.getService().getUrl(); } catch(_) {}

  console.log("Carga #" + carga + " | " + cdOrigem + " | " + filiais.length + " filial(is) | " + (MODO_TESTE ? "TESTE" : "PRODUCAO"));

  for (var f = 0; f < filiais.length; f++) {
    var filial       = filiais[f];
    var filialPadded = padFilial(filial);
    var _fn   = String(filial).replace(/\D/g, '');
    var _norm = _fn.replace(/^0+/, '') || '0';
    var rastreio = rastreios[_norm] || rastreios[filial] || rastreios[filialPadded]
      || rastreios[_fn] || rastreios[_norm.padStart(3,'0')]
      || rastreios[_norm.padStart(4,'0')] || rastreios[_norm.padStart(5,'0')] || null;

    var itens    = itensPorFilial[filial] || itensPorFilial[String(filial).replace(/^0+/, '')] || [];
    var contatos = gerarEmailsFilial(filial);
    var emailsValidos = MODO_TESTE
      ? [EMAIL_TESTE]
      : [contatos.gerente, contatos.lidercomercial, contatos.estoquista];

    // FIX v2.5: emoji no assunto — GmailApp lida melhor com UTF-8 no subject que MailApp,
    // mas a causa raiz era o emoji literal no string. Usando HTML entity-safe unicode escape.
    var assunto = (MODO_TESTE ? "[TESTE] " : "") + "Nova carga a caminho da sua filial";

    var html = montarEmailFilial(filialPadded, carga, freteLabel, dataFormatada, rastreio, itens, scriptUrl);

    var emailsEnviados = [];
    var emailsFalha = [];

    for (var e = 0; e < emailsValidos.length; e++) {
      var emailDest = emailsValidos[e].trim();
      console.log("Tentando enviar para: " + emailDest + " (valido: " + isValidEmail(emailDest) + ")");
      if (!isValidEmail(emailDest)) {
        emailsFalha.push({ email: emailDest, erro: 'Endereco invalido: ' + emailDest });
        continue;
      }

      var opts = { to: emailDest, subject: assunto, htmlBody: html, replyTo: NOREPLY_EMAIL, inlineImages: {} };
      if (logoBlob) opts.inlineImages['logo_magalu'] = logoBlob;
      if (pdfAnexo) opts.attachments = [pdfAnexo];

      try {
        GmailApp.sendEmail(emailDest, assunto, '', opts);
        console.log("OK -> " + emailDest);
        emailsEnviados.push(emailDest);
      } catch(err) {
        console.log("ERRO -> " + emailDest + ": " + err.message);
        emailsFalha.push({ email: emailDest, erro: err.message });
      }
    }

    console.log("Filial " + filialPadded + " - enviados: " + emailsEnviados.length + ", falhas: " + emailsFalha.length);
    if (emailsFalha.length === 0) {
      console.log("OK Filial " + filialPadded + " - chamando logEmailEnviado");
      logEmailEnviado(carga, _norm, emailsValidos, cdOrigem); // v2.5: passa cdOrigem
      resultados.push({ filial: filialPadded, status: 'ok', itens: itens, rastreio: rastreio, emails: emailsValidos });
    } else if (emailsEnviados.length === 0) {
      console.log("ERRO Filial " + filialPadded + ": Nenhum destinatario valido");
      resultados.push({ filial: filialPadded, status: 'erro', erro: 'Nenhum destinatario valido. Falhas: ' + JSON.stringify(emailsFalha), itens: itens, rastreio: rastreio, emails: emailsValidos });
    } else {
      console.log("PARCIAL Filial " + filialPadded + ": " + emailsEnviados.length + " OK, " + emailsFalha.length + " falharam");
      var falhaMsg = emailsFalha.map(function(fx) { return fx.email + ': ' + fx.erro; }).join('; ');
      resultados.push({ filial: filialPadded, status: 'parcial', erro: falhaMsg, itens: itens, rastreio: rastreio, emails: emailsEnviados, emailsFalha: emailsFalha });
    }
  }

  try {
    var envCount     = resultados.filter(function(r){ return r.status === 'ok'; }).length;
    var parcialCount = resultados.filter(function(r){ return r.status === 'parcial'; }).length;
    var erroCount    = resultados.filter(function(r){ return r.status === 'erro'; }).length;
    var totalFiliais = filiais.length;
    var sucessoMsg;
    if (erroCount === 0 && parcialCount === 0) {
      sucessoMsg = envCount === 1 ? "1 filial atendida" : envCount + " filiais atendidas";
    } else {
      sucessoMsg = envCount + " de " + totalFiliais + " filiais";
      if (parcialCount > 0) sucessoMsg += " | " + parcialCount + " parcial";
      if (erroCount > 0)    sucessoMsg += " | " + erroCount + " com erro";
    }

    // Seleciona lista de relatório por CD de origem
    // MODO_TESTE: envia APENAS para joao.marques, independente do CD
    var listaRelatorio;
    if (MODO_TESTE) {
      listaRelatorio = [EMAIL_TESTE];
    } else {
      var cdNorm = String(cdOrigem).trim().toUpperCase();
      if (cdNorm === 'CD991' || cdNorm === '991') {
        listaRelatorio = EMAILS_RELATORIO_CD991;
      } else {
        // CD38 ou qualquer outro CD
        listaRelatorio = EMAILS_RELATORIO_CD38;
      }
    }

    if (!listaRelatorio || listaRelatorio.length === 0) {
      console.log("Relatorio: nenhum destinatario configurado para " + cdOrigem + ". Pulando envio.");
    } else {
      var subjectRelatorio = (MODO_TESTE ? "[TESTE] " : "") + "Relatório de Envio - Carga #" + carga;
      var htmlRelatorio = montarEmailRelatorio(carga, freteLabel, dataFormatada, resultados, cdOrigem);

      for (var rd = 0; rd < listaRelatorio.length; rd++) {
        try {
          var optsRd = {
            to: listaRelatorio[rd],
            subject: subjectRelatorio,
            htmlBody: htmlRelatorio,
            replyTo: EMAIL_RESPONSAVEL,
            inlineImages: {}
          };
          if (logoBlob) optsRd.inlineImages['logo_magalu'] = logoBlob;
          GmailApp.sendEmail(listaRelatorio[rd], subjectRelatorio, '', optsRd);
          console.log("Relatorio OK -> " + listaRelatorio[rd]);
        } catch(e2) { console.log("Relatorio falhou para " + listaRelatorio[rd] + ": " + e2.message); }
      }
      console.log("Relatorio enviado para " + listaRelatorio.length + " destinatario(s) [" + cdOrigem + (MODO_TESTE ? " - TESTE" : "") + "].");
    }
  } catch(err) { console.log("Relatorio falhou: " + err.message); }

  var enviados = resultados.filter(function(r){ return r.status === 'ok'; }).map(function(r){ return r.filial; });
  var erros    = resultados.filter(function(r){ return r.status !== 'ok'; }).map(function(r){ return { filial: r.filial, erro: r.erro }; });
  return resposta({ ok: true, enviados: enviados, erros: erros });
}

// ============================================
// ROTEADOR HTTP (doGet / doPost)
// ============================================

function doGet(e) {
  var p = e && e.parameter ? e.parameter : {};
  var acao = p.acao || '';

  // CORS preflight response
  if (e && e.parameter && e.parameter.method === 'OPTIONS') {
    return ContentService.createTextOutput('')
      .setMimeType(ContentService.MimeType.TEXT);
  }

  if (acao === 'pixel') {
    logAberturaEmail(p.carga, p.filial);
    return ContentService.createTextOutput('').setMimeType(ContentService.MimeType.TEXT);
  }

  if (acao === 'checkEnviadas') {
    return checkEnviadas(p.cargas || '', p.cd || '');
  }

  if (acao === 'enviarEmails') {
    // Converte parâmetros GET para o formato esperado
    var dados = {
      filiais: (p.filiais || '').split(',').map(function(f){ return f.trim(); }).filter(function(f){ return f; }),
      carga: p.carga || '',
      freightType: p.freightType || 'DEDICATED',
      departureDate: p.departureDate || '',
      rastreios: {},
      itensPorFilial: {},
      cd: p.cd || 'N/A'
    };
    // Tenta parsear itensPorFilial se vier como JSON
    if (p.itensPorFilial) {
      try {
        dados.itensPorFilial = JSON.parse(p.itensPorFilial);
      } catch(_) {}
    }
    return enviarEmailsParaFiliais(dados);
  }

  return resposta({ ok: false, erro: 'acao invalida' });
}

function doPost(e) {
  try {
    var dados = JSON.parse(e.postData.contents);
    var acao = dados.acao || '';
    if (acao === 'enviarEmails') return enviarEmailsParaFiliais(dados);
    return resposta({ ok: false, erro: 'acao invalida' });
  } catch(err) {
    return resposta({ ok: false, erro: err.message });
  }
}

function resposta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================
// PREVIEW / TESTE
// ============================================

function testarPreviewVisual() {
  var DEST = "joao.marques@magazineluiza.com.br";
  var pdfAnexo = obterPdfAnexo();
  var logoBlob = obterLogoBlob();
  var scriptUrl = '';
  try { scriptUrl = ScriptApp.getService().getUrl(); } catch(_) {}
  var dataFormatada = Utilities.formatDate(new Date(), "America/Sao_Paulo", "dd/MM/yyyy 'às' HH:mm");

  var itensFake = [
    { produto: "Monitor 24pol LG", qtd: 2 },
    { produto: "Notebook Dell Inspiron", qtd: 1 },
    { produto: "Teclado USB sem fio", qtd: 5 }
  ];

  var assuntoFilial = "[PREVIEW] Nova carga a caminho da sua filial";
  var optsFilial = {
    to: DEST, subject: assuntoFilial,
    htmlBody: montarEmailFilial('344', '9999', 'Correios', dataFormatada, 'OY666495229BR', itensFake, scriptUrl),
    replyTo: NOREPLY_EMAIL, inlineImages: {}
  };
  if (logoBlob) optsFilial.inlineImages['logo_magalu'] = logoBlob;
  if (pdfAnexo) optsFilial.attachments = [pdfAnexo];
  GmailApp.sendEmail(DEST, assuntoFilial, '', optsFilial);
  console.log("Preview FILIAL enviado para " + DEST);

  var resultadosFake = [
    { filial: '344', status: 'ok',   rastreio: 'OY666495229BR', itens: itensFake,                      emails: ['gerente344@magazineluiza.com.br','lidercomercial344@magazineluiza.com.br','estoquista344@magazineluiza.com.br'] },
    { filial: '010', status: 'ok',   rastreio: 'OY777888999BR', itens: [{ produto: "TC500", qtd: 5 }], emails: ['gerente010@magazineluiza.com.br','lidercomercial010@magazineluiza.com.br','estoquista010@magazineluiza.com.br'] },
    { filial: '001', status: 'erro', rastreio: null,             itens: [{ produto: "Impressora HP", qtd: 3 }], erro: 'Cota diaria de e-mails atingida', emails: [] }
  ];

  var assuntoRel = "[PREVIEW] Relatório de Envio - Carga #9999";
  var optsRelatorio = {
    to: DEST, subject: assuntoRel,
    htmlBody: montarEmailRelatorio('9999', 'Correios', dataFormatada, resultadosFake, 'CD991'),
    replyTo: EMAIL_RESPONSAVEL, inlineImages: {}
  };
  if (logoBlob) optsRelatorio.inlineImages['logo_magalu'] = logoBlob;
  GmailApp.sendEmail(DEST, assuntoRel, '', optsRelatorio);
  console.log("Preview RELATORIO enviado para " + DEST);
  console.log("Dois e-mails de preview enviados.");
}

// Função de teste que SÓ escreve na planilha, NÃO envia e-mails
function testarApenasPlanilha() {
  console.log('=== TESTE APENAS PLANILHA ===');
  try {
    var sheet = getTrackingSheet();
    console.log('Sheet obtida: ' + (sheet ? 'OK' : 'NULL'));
    console.log('Sheet name: ' + sheet.getName());
    console.log('Last row: ' + sheet.getLastRow());

    // Tenta escrever uma linha de teste
    var agora = Utilities.formatDate(new Date(), "America/Sao_Paulo", "dd/MM/yyyy HH:mm:ss");
    sheet.appendRow(['TESTE', 'CD38', '999', 'teste@teste.com', agora, 'ENVIADO', '']);
    console.log('Linha de teste adicionada com sucesso!');
  } catch(e) {
    console.log('ERRO: ' + e.message);
    console.log('Stack: ' + e.stack);
  }
}

function testarEnvioCompleto() {
  var dadosFake = {
    filiais: ["344", "10", "1", "1000"],
    carga: "9999", freightType: "CORREIOS",
    departureDate: new Date().toISOString(),
    rastreios: { "344": "OY666495229BR", "10": "OY777888999BR" },
    itensPorFilial: {
      "344":  [{ produto: "Monitor 24pol", qtd: 2 }, { produto: "Notebook Dell", qtd: 1 }],
      "10":   [{ produto: "TC500", qtd: 5 }],
      "1":    [{ produto: "Impressora HP", qtd: 3 }],
      "1000": [{ produto: "Teclado USB", qtd: 10 }, { produto: "Mouse Sem Fio", qtd: 10 }]
    },
    cd: 'CD38'
  };
  console.log(enviarEmailsParaFiliais(dadosFake).getContent());
}