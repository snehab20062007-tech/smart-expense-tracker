require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT) || 5432,
});

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS transactions (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      amount NUMERIC(12, 2) NOT NULL,
      type VARCHAR(20) NOT NULL,
      category VARCHAR(100) NOT NULL,
      date VARCHAR(20) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log('PostgreSQL connected & transactions table ready!');
}

app.get('/api/transactions', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM transactions ORDER BY id DESC');
    const formatted = result.rows.map((row) => ({
      ...row,
      amount: Number(row.amount),
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/transactions', async (req, res) => {
  try {
    const { title, amount, type, category, date } = req.body;
    const result = await pool.query(
      'INSERT INTO transactions (title, amount, type, category, date) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [title, amount, type, category, date]
    );
    const created = { ...result.rows[0], amount: Number(result.rows[0].amount) };
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/transactions/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM transactions WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
initDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Backend API running on http://localhost:${PORT}`));
  })
  .catch((err) => console.error('Database connection failed:', err.message));
