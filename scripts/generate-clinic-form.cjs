const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const doc = new PDFDocument({ 
  size: 'A4', 
  margin: 40,
  autoFirstPage: true,
  bufferPages: true,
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
const dark = '#1e293b';
const gray = '#64748b';
const border = '#94a3b8';
const W = doc.page.width - 80;
const L = 40;

doc.rect(0, 0, doc.page.width, 70).fill(teal);
doc.fontSize(22).font('Helvetica-Bold').fillColor('#ffffff').text('VISSMED', 0, 18, { align: 'center' });
doc.fontSize(9).font('Helvetica').fillColor('#d1fae5').text('Formulário de Cadastro de Clínica | www.vissmed.com.br', 0, 46, { align: 'center' });

let y = 80;

function section(title) {
  doc.rect(L, y, W, 18).fill(teal);
  doc.fontSize(8).font('Helvetica-Bold').fillColor('#fff').text(title.toUpperCase(), L + 6, y + 5);
  y += 22;
}

function line(label, x, w) {
  doc.fontSize(7).font('Helvetica-Bold').fillColor(dark).text(label, x, y);
  doc.moveTo(x, y + 16).lineTo(x + w, y + 16).strokeColor(border).lineWidth(0.4).stroke();
}

function row1(label) {
  line(label, L, W);
  y += 22;
}

function row2(l1, l2) {
  const hw = (W - 10) / 2;
  line(l1, L, hw);
  line(l2, L + hw + 10, hw);
  y += 22;
}

function row3(l1, l2, l3) {
  const tw = (W - 20) / 3;
  line(l1, L, tw);
  line(l2, L + tw + 10, tw);
  line(l3, L + tw * 2 + 20, tw);
  y += 22;
}

section('1. Dados da Clínica');
row1('Nome da Clínica / Razão Social');
row2('CNPJ', 'E-mail');
row2('Telefone / WhatsApp', 'Site (opcional)');

y += 4;
section('2. Endereço');
row2('CEP', 'Número');
row1('Endereço (Rua / Avenida)');
row2('Cidade', 'Estado (UF)');

y += 4;
section('3. Administrador (Login Principal)');
row1('Nome Completo do Responsável');
row2('E-mail de Acesso', 'Telefone');
doc.fontSize(6).font('Helvetica').fillColor(gray).text('* Senha provisória será enviada por e-mail. O administrador poderá alterá-la no primeiro acesso.', L, y);
y += 12;

y += 4;
section('4. Equipe Médica');
doc.fontSize(6).font('Helvetica').fillColor(gray).text('Liste os médicos que terão acesso. Caso precise de mais espaço, anexe uma lista separada.', L, y);
y += 12;

for (let i = 1; i <= 5; i++) {
  doc.fontSize(6).font('Helvetica-Bold').fillColor(teal).text(`${i}.`, L, y + 1);
  const tw = (W - 30) / 3;
  line('Nome', L + 12, tw);
  line('Especialidade', L + 12 + tw + 5, tw);
  line('CRM', L + 12 + tw * 2 + 10, tw);
  y += 20;
}

y += 4;
section('5. Módulos Desejados (marque com X)');

const mods = [
  'Lista de Espera', 
  'Transcrição por IA',
  'Telemedicina (Videochamada)', 
  'Confirmação Automática de Agenda'
];
const modW = (W - 10) / 2;
for (let i = 0; i < mods.length; i += 2) {
  const x1 = L;
  const x2 = L + modW + 10;
  doc.rect(x1, y, 8, 8).strokeColor(border).lineWidth(0.4).stroke();
  doc.fontSize(7).font('Helvetica').fillColor(dark).text(mods[i], x1 + 12, y + 1);
  if (mods[i + 1]) {
    doc.rect(x2, y, 8, 8).strokeColor(border).lineWidth(0.4).stroke();
    doc.fontSize(7).font('Helvetica').fillColor(dark).text(mods[i + 1], x2 + 12, y + 1);
  }
  y += 14;
}

y += 4;
section('6. Configuração do Plano');
row2('Créditos Mensais de IA (padrão: 250)', 'Créditos de Mensagens (padrão: 100)');
row2('Dia de Renovação dos Créditos (1-28)', 'Valor Mensal do Plano (R$)');

y += 6;
doc.rect(L, y, W, 36).fill('#f0fdf4');
doc.fontSize(7).font('Helvetica-Bold').fillColor(teal).text('COMO ENVIAR:', L + 8, y + 6);
doc.fontSize(7).font('Helvetica').fillColor(gray)
  .text('Preencha este formulário e envie para o e-mail ou WhatsApp da Vissmed.', L + 8, y + 16)
  .text('Após o cadastro, os dados de acesso serão enviados ao e-mail do administrador informado acima.', L + 8, y + 26);

const footerY = doc.page.height - 25;
doc.moveTo(L, footerY - 5).lineTo(L + W, footerY - 5).strokeColor(teal).lineWidth(0.3).stroke();
doc.fontSize(6).font('Helvetica').fillColor(teal).text('Vissmed - Plataforma de Gestão para Clínicas Médicas | www.vissmed.com.br', L, footerY, { align: 'center', width: W });

doc.end();

stream.on('finish', () => {
  console.log('PDF gerado com sucesso:', outputPath);
});
