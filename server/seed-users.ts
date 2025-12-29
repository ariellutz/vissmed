import { Pool } from "pg";
import bcrypt from "bcryptjs";

export async function seedDefaultUsers() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    const adminPassword = await bcrypt.hash("admin", 10);
    const masterPassword = await bcrypt.hash("456456", 10);

    const checkAdmin = await pool.query(
      "SELECT id FROM users WHERE username = $1",
      ["admin"]
    );
    
    if (checkAdmin.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (id, username, password, name, role) 
         VALUES (gen_random_uuid(), $1, $2, $3, $4)`,
        ["admin", adminPassword, "Administrador", "admin"]
      );
      console.log("Admin user created");
    } else {
      await pool.query(
        "UPDATE users SET password = $1 WHERE username = $2",
        [adminPassword, "admin"]
      );
      console.log("Admin password updated");
    }

    const checkMaster = await pool.query(
      "SELECT id FROM users WHERE username = $1",
      ["master"]
    );
    
    if (checkMaster.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (id, username, password, name, role) 
         VALUES (gen_random_uuid(), $1, $2, $3, $4)`,
        ["master", masterPassword, "Vissmed Master", "master"]
      );
      console.log("Master user created");
    } else {
      await pool.query(
        "UPDATE users SET password = $1 WHERE username = $2",
        [masterPassword, "master"]
      );
      console.log("Master password updated");
    }

  } catch (error) {
    console.error("Error seeding default users:", error);
    throw error;
  } finally {
    await pool.end();
  }
}
