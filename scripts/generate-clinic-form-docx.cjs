const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType, HeadingLevel, ShadingType, TableLayoutType } = require('docx');
const fs = require('fs');
const path = require('path');

const teal = '4a9f91';
const white = 'FFFFFF';
const lightGreen = 'f0fdf4';
const grayText = '64748b';

function sectionHeader(text) {
  return new Paragraph({
    spacing: { before: 160, after: 80 },
    shading: { type: ShadingType.SOLID, color: teal, fill: teal },
    children: [
      new TextRun({ text: text.toUpperCase(), bold: true, color: white, size: 17, font: 'Arial' }),
    ],
    indent: { left: 100, right: 100 },
  });
}

function fieldRow(labels) {
  const cells = labels.map(label => 
    new TableCell({
      width: { size: Math.floor(10000 / labels.length), type: WidthType.DXA },
      borders: {
        top: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.SINGLE, size: 1, color: '94a3b8' },
      },
      children: [
        new Paragraph({
          spacing: { before: 40, after: 120 },
          children: [new TextRun({ text: label, bold: true, size: 15, font: 'Arial', color: '1e293b' })],
        }),
      ],
    })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [new TableRow({ children: cells })],
  });
}

function smallNote(text) {
  return new Paragraph({
    spacing: { before: 20, after: 60 },
    children: [new TextRun({ text, size: 12, font: 'Arial', color: grayText, italics: true })],
  });
}

function doctorRow(num) {
  const cells = [
    new TableCell({
      width: { size: 500, type: WidthType.DXA },
      borders: { top: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE } },
      children: [new Paragraph({ children: [new TextRun({ text: `${num}.`, bold: true, size: 14, font: 'Arial', color: teal })] })],
    }),
    ...['Nome', 'Especialidade', 'CRM'].map(label =>
      new TableCell({
        width: { size: 3100, type: WidthType.DXA },
        borders: { top: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.SINGLE, size: 1, color: '94a3b8' } },
        children: [new Paragraph({ spacing: { before: 20, after: 100 }, children: [new TextRun({ text: label, bold: true, size: 14, font: 'Arial', color: '1e293b' })] })],
      })
    ),
  ];

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [new TableRow({ children: cells })],
  });
}

function checkboxLine(mod1, mod2) {
  return new Paragraph({
    spacing: { before: 40, after: 40 },
    children: [
      new TextRun({ text: '☐ ', size: 18, font: 'Arial' }),
      new TextRun({ text: mod1, size: 15, font: 'Arial', color: '1e293b' }),
      new TextRun({ text: '          ', size: 15 }),
      new TextRun({ text: '☐ ', size: 18, font: 'Arial' }),
      new TextRun({ text: mod2, size: 15, font: 'Arial', color: '1e293b' }),
    ],
  });
}

const doc = new Document({
  sections: [{
    properties: {
      page: {
        margin: { top: 500, bottom: 400, left: 700, right: 700 },
      },
    },
    children: [
      new Paragraph({
        spacing: { after: 0 },
        alignment: AlignmentType.CENTER,
        shading: { type: ShadingType.SOLID, color: teal, fill: teal },
        children: [new TextRun({ text: 'VISSMED', bold: true, color: white, size: 40, font: 'Arial' })],
      }),
      new Paragraph({
        spacing: { before: 0, after: 100 },
        alignment: AlignmentType.CENTER,
        shading: { type: ShadingType.SOLID, color: teal, fill: teal },
        children: [new TextRun({ text: 'Formulário de Cadastro de Clínica  |  www.vissmed.com.br', color: 'd1fae5', size: 16, font: 'Arial' })],
      }),

      sectionHeader('1. Dados da Clínica'),
      fieldRow(['Nome da Clínica / Razão Social']),
      fieldRow(['CNPJ', 'E-mail']),
      fieldRow(['Telefone / WhatsApp', 'Site (opcional)']),

      sectionHeader('2. Endereço'),
      fieldRow(['CEP', 'Número']),
      fieldRow(['Endereço (Rua / Avenida)']),
      fieldRow(['Cidade', 'Estado (UF)']),

      sectionHeader('3. Administrador (Login Principal)'),
      fieldRow(['Nome Completo do Responsável']),
      fieldRow(['E-mail de Acesso', 'Telefone']),
      smallNote('* Senha provisória será enviada por e-mail. O administrador poderá alterá-la no primeiro acesso.'),

      sectionHeader('4. Equipe Médica'),
      smallNote('Liste os médicos que terão acesso. Caso precise de mais espaço, anexe uma lista separada.'),
      doctorRow(1),
      doctorRow(2),
      doctorRow(3),
      doctorRow(4),
      doctorRow(5),

      sectionHeader('5. Módulos Desejados (marque com X)'),
      checkboxLine('Lista de Espera', 'Transcrição por IA'),
      checkboxLine('Telemedicina (Videochamada)', 'Confirmação Automática de Agenda'),

      sectionHeader('6. Configuração do Plano'),
      fieldRow(['Créditos Mensais de IA (padrão: 250)', 'Créditos de Mensagens (padrão: 100)']),
      fieldRow(['Dia de Renovação dos Créditos (1-28)', 'Valor Mensal do Plano (R$)']),

      new Paragraph({ spacing: { before: 120 } }),
      new Paragraph({
        spacing: { before: 40, after: 20 },
        shading: { type: ShadingType.SOLID, color: lightGreen, fill: lightGreen },
        children: [
          new TextRun({ text: 'COMO ENVIAR: ', bold: true, size: 14, font: 'Arial', color: teal }),
          new TextRun({ text: 'Preencha e envie para o e-mail ou WhatsApp da Vissmed.', size: 14, font: 'Arial', color: grayText }),
        ],
      }),
      new Paragraph({
        spacing: { before: 0, after: 40 },
        shading: { type: ShadingType.SOLID, color: lightGreen, fill: lightGreen },
        children: [
          new TextRun({ text: 'Após o cadastro, os dados de acesso serão enviados ao e-mail do administrador informado acima.', size: 14, font: 'Arial', color: grayText }),
        ],
      }),
    ],
  }],
});

Packer.toBuffer(doc).then(buffer => {
  const outPath = path.join(__dirname, '..', 'client', 'public', 'formulario-cadastro-clinica.docx');
  fs.writeFileSync(outPath, buffer);
  console.log('DOCX gerado com sucesso:', outPath);
});
