const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Database connectie
const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:secret@database:5432/appdb',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// Test database connectie bij opstarten
pool.query('SELECT NOW()', (err, res) => {
    if (err) {
        console.error('❌ Database connectie GEFAALD:', err.message);
    } else {
        console.log('✅ Database connectie succesvol!');
        console.log('   Timestamp:', res.rows[0].now);
    }
});

// Initialiseer database tabel
async function initDatabase() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS messages (
                                                    id SERIAL PRIMARY KEY,
                                                    text TEXT NOT NULL,
                                                    created_at TIMESTAMP DEFAULT NOW()
                )
        `);
        console.log('✅ Database tabel "messages" klaar');
    } catch (err) {
        console.error('❌ Fout bij aanmaken tabel:', err.message);
    }
}

initDatabase();

// ============================================
// ROUTES
// ============================================

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        service: 'novi-devops-2025-les-3-app',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development'
    });
});

// Database health check
app.get('/health/db', async (req, res) => {
    try {
        const result = await pool.query('SELECT NOW()');
        res.json({
            status: 'healthy',
            database: 'connected',
            timestamp: result.rows[0].now
        });
    } catch (err) {
        res.status(500).json({
            status: 'unhealthy',
            database: 'disconnected',
            error: err.message
        });
    }
});

// Homepage
app.get('/', (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html lang="nl">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>NOVI DevOps 2025/11 - Les 3</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          max-width: 800px;
          margin: 50px auto;
          padding: 20px;
          line-height: 1.6;
        }
        h1 { color: #333; }
        code {
          background: #f4f4f4;
          padding: 2px 6px;
          border-radius: 3px;
        }
        pre {
          background: #f4f4f4;
          padding: 15px;
          border-radius: 5px;
          overflow-x: auto;
        }
        .status {
          background: #e8f5e9;
          padding: 15px;
          border-left: 4px solid #4caf50;
          margin: 20px 0;
        }
        ul { line-height: 2; }
      </style>
    </head>
    <body>
      <h1>🐳 NOVI DevOps 2025/11 - Les 3</h1>
      <p><strong>Docker Compose</strong></p>
      
      <div class="status">
        <h3>✅ Container Status: Running</h3>
        <p><strong>Port:</strong> ${PORT}</p>
        <p><strong>Environment:</strong> ${process.env.NODE_ENV || 'development'}</p>
        <p><strong>Container ID:</strong> ${require('os').hostname()}</p>
      </div>

      <h2>📡 API Endpoints</h2>
      <ul>
        <li><a href="/health">GET /health</a> - Application health</li>
        <li><a href="/health/db">GET /health/db</a> - Database health</li>
        <li><a href="/api/messages">GET /api/messages</a> - Alle berichten</li>
        <li>POST /api/messages - Nieuw bericht</li>
        <li>GET /api/messages/:id - Specifiek bericht</li>
        <li>DELETE /api/messages/:id - Verwijder bericht</li>
        <li><a href="/api/db/info">GET /api/db/info</a> - Database info</li>
      </ul>

      <h2>🧪 Test de API</h2>
      <p>POST een bericht:</p>
      <pre>curl -X POST http://localhost:${PORT}/api/messages \\
  -H "Content-Type: application/json" \\
  -d '{"text":"Hallo vanuit Docker!"}'</pre>

      <p>Bekijk alle berichten:</p>
      <pre>curl http://localhost:${PORT}/api/messages</pre>
    </body>
    </html>
  `);
});

// GET alle messages
app.get('/api/messages', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM messages ORDER BY created_at DESC LIMIT 100'
        );
        res.json({
            success: true,
            count: result.rows.length,
            messages: result.rows
        });
    } catch (err) {
        console.error('Error fetching messages:', err);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

// POST nieuw message
app.post('/api/messages', async (req, res) => {
    const { text } = req.body;

    if (!text || text.trim() === '') {
        return res.status(400).json({
            success: false,
            error: 'Text is verplicht'
        });
    }

    try {
        const result = await pool.query(
            'INSERT INTO messages (text) VALUES ($1) RETURNING *',
            [text]
        );
        res.status(201).json({
            success: true,
            message: result.rows[0]
        });
    } catch (err) {
        console.error('Error creating message:', err);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

// GET specifiek message
app.get('/api/messages/:id', async (req, res) => {
    const { id } = req.params;

    try {
        const result = await pool.query(
            'SELECT * FROM messages WHERE id = $1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Message niet gevonden'
            });
        }

        res.json({
            success: true,
            message: result.rows[0]
        });
    } catch (err) {
        console.error('Error fetching message:', err);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

// DELETE message
app.delete('/api/messages/:id', async (req, res) => {
    const { id } = req.params;

    try {
        const result = await pool.query(
            'DELETE FROM messages WHERE id = $1 RETURNING *',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Message niet gevonden'
            });
        }

        res.json({
            success: true,
            message: 'Message verwijderd',
            deleted: result.rows[0]
        });
    } catch (err) {
        console.error('Error deleting message:', err);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

// Database info endpoint
app.get('/api/db/info', async (req, res) => {
    try {
        const versionResult = await pool.query('SELECT version()');
        const countResult = await pool.query('SELECT COUNT(*) FROM messages');
        const sizeResult = await pool.query(`
      SELECT pg_size_pretty(pg_database_size('appdb')) as size
    `);

        res.json({
            success: true,
            database: {
                version: versionResult.rows[0].version,
                messageCount: parseInt(countResult.rows[0].count),
                databaseSize: sizeResult.rows[0].size,
                connectionString: process.env.DATABASE_URL ? '✓ Configured via ENV' : '✗ Using default'
            }
        });
    } catch (err) {
        console.error('Error fetching db info:', err);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint niet gevonden',
        path: req.path
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: err.message
    });
});

// Server starten
app.listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('='.repeat(50));
    console.log('🚀 Docker Compose Workshop App');
    console.log('='.repeat(50));
    console.log(`✅ Server draait op poort ${PORT}`);
    console.log(`🌍 Open: http://localhost:${PORT}`);
    console.log(`🏥 Health: http://localhost:${PORT}/health`);
    console.log(`📊 API: http://localhost:${PORT}/api/messages`);
    console.log('='.repeat(50));
    console.log('');
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM ontvangen, server sluit af...');
    pool.end(() => {
        console.log('Database connecties gesloten');
        process.exit(0);
    });
});