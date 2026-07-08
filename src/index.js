const express = require('express');
const { default: makeWASocket, DisconnectReason, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const QRCode = require('qrcode');
const pino = require('pino');

const app = express();
app.use(express.json());

// Estado global
let sock = null;
let qrCodeData = null;
let isReady = false;
let connectionInfo = null;

const logger = pino({ level: 'silent' }); // Silencia logs internos do Baileys

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('/app/sessions');

    sock = makeWASocket({
        auth: state,
        printQRInTerminal: true,
        logger: logger,
    });

    // Salva credenciais quando atualizam
    sock.ev.on('creds.update', saveCreds);

    // Eventos de conexão
    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log('[WhatsApp] QR Code gerado');
            qrCodeData = await QRCode.toDataURL(qr);
            isReady = false;
        }

        if (connection === 'open') {
            console.log('[WhatsApp] Conectado!');
            isReady = true;
            qrCodeData = null;
            connectionInfo = sock.user;
        }

        if (connection === 'close') {
            isReady = false;
            const statusCode = (lastDisconnect?.error)?.output?.statusCode;
            const shouldReconnect = statusCode !== DisconnectReason.loggedOut && statusCode !== 405;
            console.log(`[WhatsApp] Desconectado. Código: ${statusCode}. Reconectar: ${shouldReconnect}`);

            if (statusCode === 405) {
                // Precisa deletar sessão e reconectar do zero
                console.log('[WhatsApp] Sessão incompatível (405). Limpando e reconectando...');
                const fs = require('fs');
                const path = '/app/sessions';
                try {
                    fs.rmSync(path, { recursive: true, force: true });
                    fs.mkdirSync(path, { recursive: true });
                } catch (e) {}
                setTimeout(() => connectToWhatsApp(), 2000);
            } else if (shouldReconnect) {
                setTimeout(() => connectToWhatsApp(), 3000);
            } else {
                console.log('[WhatsApp] Logout. Escaneie o QR novamente.');
                sock = null;
                connectionInfo = null;
            }
        }
    });
}

// ==================== ROTAS ====================

app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.get('/status', (req, res) => {
    res.json({
        logged_in: isReady,
        user: connectionInfo ? {
            name: connectionInfo.name || 'N/A',
            phone: connectionInfo.id?.split(':')[0] || 'N/A',
        } : null,
    });
});

app.get('/login', async (req, res) => {
    if (isReady) {
        const name = connectionInfo?.name || 'N/A';
        const phone = connectionInfo?.id?.split(':')[0] || 'N/A';
        return res.send(`
            <html><body style="font-family:sans-serif;text-align:center;padding:40px;">
                <h2>✅ WhatsApp conectado!</h2>
                <p>Nome: <strong>${name}</strong></p>
                <p>Número: ${phone}</p>
                <p><a href="/status">Status</a> | <a href="/docs">Docs</a></p>
            </body></html>
        `);
    }

    if (qrCodeData) {
        return res.send(`
            <html>
            <head><title>WhatsApp Login</title></head>
            <body style="font-family:sans-serif;text-align:center;padding:40px;">
                <h2>📱 Escaneie o QR Code</h2>
                <p>WhatsApp → Dispositivos conectados → Conectar dispositivo</p>
                <img src="${qrCodeData}" style="width:300px;height:300px;border:2px solid #25D366;border-radius:8px;" />
                <br/><br/>
                <p>Aguardando conexão...</p>
                <script>setInterval(()=>fetch('/status').then(r=>r.json()).then(d=>{if(d.logged_in)location.reload()}),3000);</script>
            </body></html>
        `);
    }

    res.send(`
        <html><body style="font-family:sans-serif;text-align:center;padding:40px;">
            <h2>⏳ Gerando QR Code...</h2>
            <p>Aguarde alguns segundos e recarregue.</p>
            <script>setTimeout(()=>location.reload(),5000);</script>
        </body></html>
    `);
});

app.get('/login/json', (req, res) => {
    if (isReady) return res.json({ status: 'logged_in' });
    if (qrCodeData) return res.json({ status: 'qr_code', qr_base64: qrCodeData });
    res.json({ status: 'waiting', message: 'QR Code ainda não gerado' });
});

app.post('/send-message', async (req, res) => {
    try {
        const { to, message } = req.body || {};

        if (!to || !message) {
            return res.status(400).json({
                success: false,
                detail: 'Campos "to" e "message" são obrigatórios.',
            });
        }

        if (!isReady || !sock) {
            return res.status(503).json({
                success: false,
                detail: 'WhatsApp não está conectado. Acesse /login primeiro.',
            });
        }

        // Formata número: remove +, espaços, traços
        const phone = to.replace(/[\s\-\+\(\)]/g, '');
        const jid = `${phone}@s.whatsapp.net`;

        console.log(`[API] Enviando para ${jid}...`);
        const result = await sock.sendMessage(jid, { text: message });

        res.json({
            success: true,
            detail: `Mensagem enviada para ${phone}`,
            messageId: result?.key?.id || null,
        });
    } catch (error) {
        console.error('[API] Erro:', error.message);
        res.status(500).json({
            success: false,
            detail: error.message,
        });
    }
});

app.get('/docs', (req, res) => {
    res.send(`
        <html>
        <head><title>WhatsApp API</title></head>
        <body style="font-family:sans-serif;padding:40px;max-width:800px;margin:0 auto;">
            <h1>📱 WhatsApp API (Baileys)</h1>
            <table border="1" cellpadding="10" cellspacing="0" style="border-collapse:collapse;width:100%;">
                <tr><th>Método</th><th>URL</th><th>Descrição</th></tr>
                <tr><td>GET</td><td>/health</td><td>Health check</td></tr>
                <tr><td>GET</td><td>/login</td><td>QR Code para login</td></tr>
                <tr><td>GET</td><td>/login/json</td><td>QR Code em JSON</td></tr>
                <tr><td>GET</td><td>/status</td><td>Status da conexão</td></tr>
                <tr><td>POST</td><td>/send-message</td><td>Enviar mensagem</td></tr>
            </table>
            <h3>POST /send-message</h3>
            <pre style="background:#f4f4f4;padding:15px;border-radius:4px;">
{
  "to": "5581992316097",
  "message": "Olá!"
}</pre>
        </body></html>
    `);
});

// Inicia
const PORT = process.env.PORT || 8000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] API em http://0.0.0.0:${PORT}`);
    connectToWhatsApp();
});
