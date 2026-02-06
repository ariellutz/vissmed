const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const doc = new PDFDocument({ 
  size: 'A4', 
  margin: 50,
  info: {
    Title: 'Vissmed - Formulário de Cadastro de Clínica',
    Author: 'Vissmed',
    Subject: 'Cadastro de nova clínica na plataforma Vissmed'
  }
});

const outputPath = path.join(__dirname, '..', 'client', 'public', 'formulario-cadastro-clinica.pdf');
const stream = fs.createWriteStream(outputPath);
doc.pipe(stream);

const teal = '#4a9f91';
const darkText = '#1e293b';
const grayText = '#64748b';
const lightBg = '#f1f5f9';
const borderColor = '#cbd5e1';

function drawHeader() {
  doc.rect(0, 0, doc.page.width, 120).fill(teal);

  doc.fontSize(28).font('Helvetica-Bold').fillColor('#ffffff')
    .text('VISSMED', 50, 35, { align: 'center' });

  doc.fontSize(11).font('Helvetica').fillColor('#d1fae5')
    .text('Plataforma de Gestão para Clínicas Médicas', 50, 70, { align: 'center' });

  doc.fontSize(9).fillColor('#a7f3d0')
    .text('www.vissmed.com.br', 50, 90, { align: 'center' });
}

function drawSectionTitle(title, y) {
  doc.rect(50, y, doc.page.width - 100, 28).fill(teal);
  doc.fontSize(11).font('Helvetica-Bold').fillColor('#ffffff')
    .text(title.toUpperCase(), 62, y + 8);
  return y + 38;
}

function drawField(label, y, width, hint) {
  const fieldWidth = width || (doc.page.width - 100);
  
  doc.fontSize(9).font('Helvetica-Bold').fillColor(darkText)
    .text(label, 50, y);
  
  const lineY = y + 22;
  doc.moveTo(50, lineY).lineTo(50 + fieldWidth, lineY)
    .strokeColor(borderColor).lineWidth(0.5).stroke();
  
  if (hint) {
    doc.fontSize(7).font('Helvetica').fillColor(grayText)
      .text(hint, 50, lineY + 3);
    return y + 38;
  }
  
  return y + 32;
}

function drawTwoFields(label1, label2, y, hint1, hint2) {
  const halfWidth = (doc.page.width - 115) / 2;
  const rightX = 50 + halfWidth + 15;
  
  doc.fontSize(9).font('Helvetica-Bold').fillColor(darkText)
    .text(label1, 50, y);
  const lineY = y + 22;
  doc.moveTo(50, lineY).lineTo(50 + halfWidth, lineY)
    .strokeColor(borderColor).lineWidth(0.5).stroke();
  
  if (hint1) {
    doc.fontSize(7).font('Helvetica').fillColor(grayText)
      .text(hint1, 50, lineY + 3);
  }

  doc.fontSize(9).font('Helvetica-Bold').fillColor(darkText)
    .text(label2, rightX, y);
  doc.moveTo(rightX, lineY).lineTo(rightX + halfWidth, lineY)
    .strokeColor(borderColor).lineWidth(0.5).stroke();
  
  if (hint2) {
    doc.fontSize(7).font('Helvetica').fillColor(grayText)
      .text(hint2, rightX, lineY + 3);
  }
  
  return hint1 || hint2 ? y + 38 : y + 32;
}

function drawThreeFields(label1, label2, label3, y) {
  const thirdWidth = (doc.page.width - 130) / 3;
  const x2 = 50 + thirdWidth + 15;
  const x3 = x2 + thirdWidth + 15;

  const lineY = y + 22;

  doc.fontSize(9).font('Helvetica-Bold').fillColor(darkText).text(label1, 50, y);
  doc.moveTo(50, lineY).lineTo(50 + thirdWidth, lineY).strokeColor(borderColor).lineWidth(0.5).stroke();

  doc.fontSize(9).font('Helvetica-Bold').fillColor(darkText).text(label2, x2, y);
  doc.moveTo(x2, lineY).lineTo(x2 + thirdWidth, lineY).strokeColor(borderColor).lineWidth(0.5).stroke();

  doc.fontSize(9).font('Helvetica-Bold').fillColor(darkText).text(label3, x3, y);
  doc.moveTo(x3, lineY).lineTo(x3 + thirdWidth, lineY).strokeColor(borderColor).lineWidth(0.5).stroke();

  return y + 32;
}

drawHeader();

let y = 140;

y = drawSectionTitle('Dados da Clínica', y);
y = drawField('Nome da Clínica / Razão Social', y);
y = drawTwoFields('CNPJ', 'E-mail', y, 'XX.XXX.XXX/XXXX-XX', 'contato@clinica.com.br');
y = drawField('Telefone / WhatsApp', y, (doc.page.width - 115) / 2, '(XX) XXXXX-XXXX');

y += 8;
y = drawSectionTitle('Endereço', y);
y = drawTwoFields('CEP', 'Número', y, 'XXXXX-XXX', '');
y = drawField('Endereço (Rua / Avenida)', y);
y = drawTwoFields('Cidade', 'Estado (UF)', y);

y += 8;
y = drawSectionTitle('Dados do Administrador (Login Principal)', y);
y = drawField('Nome Completo do Responsável', y);
y = drawTwoFields('E-mail de Acesso', 'Telefone do Responsável', y);

doc.fontSize(8).font('Helvetica').fillColor(grayText)
  .text('Uma senha provisória será gerada e enviada por e-mail. O administrador poderá alterá-la no primeiro acesso.', 50, y);
y += 20;

y += 8;
y = drawSectionTitle('Equipe Médica (Médicos que usarão a plataforma)', y);

doc.fontSize(8).font('Helvetica').fillColor(grayText)
  .text('Liste os médicos que terão acesso à plataforma. Caso precise de mais espaço, anexe uma lista separada.', 50, y);
y += 18;

for (let i = 1; i <= 4; i++) {
  doc.fontSize(8).font('Helvetica-Bold').fillColor(teal)
    .text(`Médico ${i}`, 50, y);
  y += 14;
  y = drawThreeFields('Nome Completo', 'Especialidade', 'CRM', y);
  y += 4;
}

y += 4;
y = drawSectionTitle('Módulos e Plano', y);

doc.fontSize(9).font('Helvetica-Bold').fillColor(darkText).text('Módulos desejados (marque com X):', 50, y);
y += 16;

const modules = [
  ['Lista de Espera (Waitlist)', 'Transcrição por IA'],
  ['Telemedicina (Videochamada)', 'Confirmação Automática de Agenda']
];

modules.forEach(pair => {
  const halfWidth = (doc.page.width - 115) / 2;
  
  doc.rect(50, y, 10, 10).strokeColor(borderColor).lineWidth(0.5).stroke();
  doc.fontSize(9).font('Helvetica').fillColor(darkText).text(pair[0], 66, y + 1);
  
  const rightX = 50 + halfWidth + 15;
  doc.rect(rightX, y, 10, 10).strokeColor(borderColor).lineWidth(0.5).stroke();
  doc.fontSize(9).font('Helvetica').fillColor(darkText).text(pair[1], rightX + 16, y + 1);
  
  y += 20;
});

y += 5;
y = drawTwoFields('Créditos Mensais de IA', 'Créditos de Mensagens', y, 'Padrão: 250', 'Padrão: 100');
y = drawTwoFields('Dia de Renovação dos Créditos', 'Valor Mensal do Plano (R$)', y, 'Dia do mês (1-28)', 'Ex: 59,90');

y += 15;

doc.rect(50, y, doc.page.width - 100, 55).fill('#f0fdf4').stroke();
doc.fontSize(8).font('Helvetica-Bold').fillColor(teal)
  .text('OBSERVAÇÕES:', 60, y + 8);
doc.fontSize(8).font('Helvetica').fillColor(grayText)
  .text('Envie este formulário preenchido para o e-mail ou WhatsApp da Vissmed.', 60, y + 22);
doc.fontSize(8).font('Helvetica').fillColor(grayText)
  .text('Após o cadastro, os dados de acesso serão enviados para o e-mail do administrador informado acima.', 60, y + 34);

const footerY = doc.page.height - 40;
doc.moveTo(50, footerY - 10).lineTo(doc.page.width - 50, footerY - 10)
  .strokeColor(teal).lineWidth(0.5).stroke();
doc.fontSize(7).font('Helvetica').fillColor(teal)
  .text('Vissmed - Plataforma de Gestão para Clínicas Médicas | www.vissmed.com.br', 50, footerY - 5, { align: 'center' });

doc.end();

stream.on('finish', () => {
  console.log('PDF gerado com sucesso:', outputPath);
});
