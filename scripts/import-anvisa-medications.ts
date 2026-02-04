import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { medications } from "../shared/schema";
import * as fs from "fs";

const { Pool } = pg;

interface AnvisaMedication {
  tipoProduto: string;
  nomeProduto: string;
  categoriaRegulatoria: string;
  numeroRegistro: string;
  classeTerapeutica: string;
  empresaDetentora: string;
  situacaoRegistro: string;
  principioAtivo: string;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ";" && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function cleanName(name: string): string {
  return name
    .replace(/^["']|["']$/g, "")
    .trim()
    .replace(/\s+/g, " ");
}

async function importMedications() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });
  const db = drizzle(pool);

  console.log("Reading ANVISA CSV file...");
  const csvPath = "/tmp/medicamentos_anvisa.csv";

  if (!fs.existsSync(csvPath)) {
    console.error("CSV file not found. Please download it first.");
    process.exit(1);
  }

  const content = fs.readFileSync(csvPath, "latin1");
  const lines = content.split("\n");

  console.log(`Total lines: ${lines.length}`);

  const validMeds: AnvisaMedication[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const fields = parseCsvLine(line);
    if (fields.length < 11) continue;

    const situacao = cleanName(fields[9]);
    if (situacao !== "VLIDO" && situacao !== "ATIVO" && situacao !== "VÁLIDO") {
      continue;
    }

    const nomeProduto = cleanName(fields[1]);
    const principioAtivo = cleanName(fields[10]);
    const classeTerapeutica = cleanName(fields[7]);

    if (!nomeProduto) continue;

    validMeds.push({
      tipoProduto: cleanName(fields[0]),
      nomeProduto,
      categoriaRegulatoria: cleanName(fields[3]),
      numeroRegistro: cleanName(fields[4]),
      classeTerapeutica,
      empresaDetentora: cleanName(fields[8]),
      situacaoRegistro: situacao,
      principioAtivo,
    });
  }

  console.log(`Found ${validMeds.length} valid medications`);

  const uniqueMeds = new Map<string, AnvisaMedication>();
  for (const med of validMeds) {
    const key = `${med.nomeProduto.toLowerCase()}|${med.principioAtivo.toLowerCase()}`;
    if (!uniqueMeds.has(key)) {
      uniqueMeds.set(key, med);
    }
  }

  console.log(`Unique medications: ${uniqueMeds.size}`);

  const medsToInsert = Array.from(uniqueMeds.values()).map((med) => ({
    name: med.nomeProduto,
    activeIngredient: med.principioAtivo || null,
    concentration: null,
    form: med.categoriaRegulatoria || null,
    category: med.classeTerapeutica || null,
    isCustom: false,
    usageCount: 0,
  }));

  console.log("Clearing existing ANVISA medications...");
  await db.delete(medications);

  console.log("Inserting medications in batches...");
  const batchSize = 500;
  let inserted = 0;

  for (let i = 0; i < medsToInsert.length; i += batchSize) {
    const batch = medsToInsert.slice(i, i + batchSize);
    await db.insert(medications).values(batch);
    inserted += batch.length;
    console.log(`Inserted ${inserted}/${medsToInsert.length} medications...`);
  }

  console.log(`\nImport complete! Total: ${inserted} medications`);
  await pool.end();
}

importMedications()
  .then(() => {
    console.log("Done!");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Error:", err);
    process.exit(1);
  });
