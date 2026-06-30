const express = require('express');
const { exec } = require('child_process');

const app = express();
const PORT = 3000;

// Fungsi untuk mengeksekusi perintah Docker di terminal OS
const runDockerCommand = (command) => {
    return new Promise((resolve) => {
        // Hapus flag -it karena Node.js tidak menjalankan TTY interaktif
        const safeCommand = command.replace('-it', ''); 
        
        exec(safeCommand, (error, stdout, stderr) => {
            if (error) {
                // Jika error (seperti saat MongoDB menolak akses), tangkap pesan errornya
                resolve({ status: 'ERROR', log: stderr || error.message });
            } else {
                resolve({ status: 'SUCCESS', log: stdout.trim() || 'Perintah berhasil dieksekusi tanpa output.' });
            }
        });
    });
};

// ==========================================
// ENDPOINT API UNTUK MONGODB (MODEL CP)
// ==========================================
app.get('/api/mongo/write', async (req, res) => {
    const cmd = `docker exec mongo-node1 mongosh --quiet --eval "db.test.insertOne({nama: 'Data_Dari_Web'})"`;
    res.json(await runDockerCommand(cmd));
});

app.get('/api/mongo/disconnect', async (req, res) => {
    res.json(await runDockerCommand(`docker network disconnect cap-dist-net mongo-node1`));
});

app.get('/api/mongo/connect', async (req, res) => {
    res.json(await runDockerCommand(`docker network connect cap-dist-net mongo-node1`));
});

// ==========================================
// ENDPOINT API UNTUK CASSANDRA (MODEL AP)
// ==========================================
app.get('/api/cassandra/read', async (req, res) => {
    const cmd = `docker exec cassandra-node1 cqlsh -e "SELECT cluster_name, data_center, rack FROM system.local;"`;
    res.json(await runDockerCommand(cmd));
});

app.get('/api/cassandra/disconnect', async (req, res) => {
    res.json(await runDockerCommand(`docker network disconnect cap-dist-net cassandra-node1`));
});

app.get('/api/cassandra/connect', async (req, res) => {
    res.json(await runDockerCommand(`docker network connect cap-dist-net cassandra-node1`));
});

// ==========================================
// FRONTEND WEB UI
// ==========================================
app.get('/', (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html lang="id">
    <head>
        <meta charset="UTF-8">
        <title>Simulasi Teorema CAP (Docker)</title>
        <style>
            body { font-family: system-ui, sans-serif; background: #f4f4f5; color: #1f2937; padding: 2rem; max-width: 1000px; margin: auto; }
            h1 { text-align: center; border-bottom: 2px solid #ddd; padding-bottom: 10px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px; }
            .card { background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            h2 { font-size: 1.2rem; margin-top: 0; }
            button { display: block; width: 100%; padding: 10px; margin-bottom: 10px; border: none; border-radius: 5px; cursor: pointer; font-weight: bold; color: white; transition: 0.2s; }
            button:hover { opacity: 0.8; }
            .btn-normal { background: #3b82f6; }
            .btn-danger { background: #ef4444; }
            .btn-success { background: #10b981; }
            .terminal { background: #111827; color: #10b981; padding: 15px; border-radius: 5px; font-family: monospace; white-space: pre-wrap; height: 250px; overflow-y: auto; margin-top: 15px; font-size: 14px; }
            .error-log { color: #ef4444; }
        </style>
    </head>
    <body>
        <h1>Panel Simulasi Teorema CAP</h1>
        <div class="grid">
            <!-- PANEL MONGODB -->
            <div class="card">
                <h2>MongoDB (Model CP)</h2>
                <p>Mengorbankan Ketersediaan demi Konsistensi Data saat terjadi partisi jaringan.</p>
                <button class="btn-normal" onclick="executeCommand('/api/mongo/write', 'term-mongo')">1. Tulis Data (Kondisi Normal)</button>
                <button class="btn-danger" onclick="executeCommand('/api/mongo/disconnect', 'term-mongo')">2. Putus Jaringan (Simulasi Partisi)</button>
                <button class="btn-normal" onclick="executeCommand('/api/mongo/write', 'term-mongo')">3. Tulis Data (Saat Partisi - Expect Error)</button>
                <button class="btn-success" onclick="executeCommand('/api/mongo/connect', 'term-mongo')">4. Sambung Kembali Jaringan</button>
                <div class="terminal" id="term-mongo">Log Output MongoDB...</div>
            </div>

            <!-- PANEL CASSANDRA -->
            <div class="card">
                <h2>Apache Cassandra (Model AP)</h2>
                <p>Mengorbankan Konsistensi mutlak demi Ketersediaan layanan saat terjadi partisi jaringan.</p>
                <button class="btn-danger" onclick="executeCommand('/api/cassandra/disconnect', 'term-cas')">1. Putus Jaringan (Simulasi Partisi)</button>
                <button class="btn-normal" onclick="executeCommand('/api/cassandra/read', 'term-cas')">2. Baca Data (Saat Partisi - Expect Success)</button>
                <button class="btn-success" onclick="executeCommand('/api/cassandra/connect', 'term-cas')">3. Sambung Kembali Jaringan</button>
                <div class="terminal" id="term-cas">Log Output Cassandra...</div>
            </div>
        </div>

        <script>
            async function executeCommand(endpoint, terminalId) {
                const terminal = document.getElementById(terminalId);
                terminal.innerHTML = '<span style="color: #fbbf24;">Mengeksekusi perintah docker...</span>';
                
                try {
                    const response = await fetch(endpoint);
                    const data = await response.json();
                    
                    if (data.status === 'ERROR') {
                        terminal.innerHTML = \`<span class="error-log">[SYSTEM ERROR] TRADE-OFF TERJADI\\n\${data.log}</span>\`;
                    } else {
                        terminal.innerHTML = \`[SUCCESS]\\n\${data.log}\`;
                    }
                } catch (error) {
                    terminal.innerHTML = \`<span class="error-log">Gagal menghubungi server Node.js lokal.</span>\`;
                }
            }
        </script>
    </body>
    </html>
    `);
});

app.listen(PORT, () => {
    console.log(`Server Dashboard beroperasi. Buka browser di http://localhost:${PORT}`);
});