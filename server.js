// server.js
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DB_PATH = path.join(__dirname, 'database.json');

// Middleware per parsing JSON
app.use(express.json());

// Servire file statici (index.html, style.css, script.js)
app.use(express.static(__dirname));

// Rotta GET /api/data - restituisce il contenuto del database.json
app.get('/api/data', (req, res) => {
  try {
    // Legge il file in modalità sincrona per semplicità
    const data = fs.readFileSync(DB_PATH, 'utf8');
    res.json(JSON.parse(data));
  } catch (error) {
    console.error('Errore lettura database:', error.message);
    res.status(500).json({ error: 'Impossibile leggere il database' });
  }
});

// Rotta POST /api/save - salva l'intero oggetto database nel file
app.post('/api/save', (req, res) => {
  try {
    const newData = req.body;
    // Verifica minimale: controlla se è un oggetto (opzionale)
    if (!newData || typeof newData !== 'object') {
      return res.status(400).json({ error: 'Dati non validi' });
    }
    // Scrive il file (con formattazione per leggibilità)
    fs.writeFileSync(DB_PATH, JSON.stringify(newData, null, 2), 'utf8');
    res.json({ success: true, message: 'Database salvato correttamente' });
  } catch (error) {
    console.error('Errore scrittura database:', error.message);
    res.status(500).json({ error: 'Impossibile salvare il database' });
  }
});

// Avvio del server
app.listen(PORT, () => {
  console.log(`Server in esecuzione su http://localhost:${PORT}`);
});
