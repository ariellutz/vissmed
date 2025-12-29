import { Pool } from "pg";
import bcrypt from "bcryptjs";

export async function seedDefaultUsers() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    const masterPassword = await bcrypt.hash("456456", 10);

    // Remove admin user that was created without a clinic (cleanup from previous seed)
    const deleteResult = await pool.query(
      "DELETE FROM users WHERE username = $1 AND role = $2 AND clinic_id IS NULL",
      ["admin", "admin"]
    );
    if (deleteResult.rowCount && deleteResult.rowCount > 0) {
      console.log("Removed orphan admin user (no clinic)");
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
