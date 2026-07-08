const { Client, LocalAuth } = require('whatsapp-web.js');
const QRCode = require('qrcode');

let client = null;
let currentQRDataURL = null;
let connectionState = 'disconnected'; // 'disconnected' | 'qr' | 'ready'

function getState() {
  return connectionState;
}

function getQRCode() {
  return currentQRDataURL;
}

function createClient() {
  client = new Client({
    authStrategy: new LocalAuth({ dataPath: '/app/auth_data' }),
    puppeteer: {
      headless: true,
      executablePath: '/usr/bin/chromium',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-software-rasterizer',
        '--disable-features=dbus',
        '--no-first-run',
        '--no-zygote',
        '--single-process',
      ],
    },
  });

  client.on('qr', async (qr) => {
    console.log('QR Code recebido. Acesse /login para escanear.');
    connectionState = 'qr';
    try {
      currentQRDataURL = await QRCode.toDataURL(qr, { width: 300, margin: 2 });
    } catch (err) {
      console.error('Erro ao gerar QR data URL:', err);
    }
  });

  client.on('ready', () => {
    console.log('✅ WhatsApp conectado e pronto!');
    connectionState = 'ready';
    currentQRDataURL = null;
  });

  client.on('authenticated', () => {
    console.log('Autenticado com sucesso.');
  });

  client.on('auth_failure', (msg) => {
    console.error('Falha na autenticação:', msg);
    connectionState = 'disconnected';
  });

  client.on('disconnected', (reason) => {
    console.log('Desconectado:', reason);
    connectionState = 'disconnected';
    currentQRDataURL = null;
    // Reconecta após 5s
    setTimeout(() => {
      console.log('Reconectando...');
      client.initialize();
    }, 5000);
  });

  console.log('Inicializando cliente WhatsApp...');
  client.initialize();
}

async function sendMessage(to, message) {
  if (!client) {
    throw new Error('Cliente não inicializado.');
  }

  if (connectionState !== 'ready') {
    throw new Error('WhatsApp não está conectado. Acesse /login primeiro.');
  }

  // Formata número: remove +, espaços, traços
  let phone = to.replace(/[\s\-\+\(\)]/g, '');

  // Formata para o padrão do whatsapp-web.js: numero@c.us
  const chatId = phone.includes('@') ? phone : `${phone}@c.us`;

  // Verifica se o número existe
  const isRegistered = await client.isRegisteredUser(chatId);
  if (!isRegistered) {
    throw new Error(`Número ${phone} não está registrado no WhatsApp.`);
  }

  // Envia mensagem
  await client.sendMessage(chatId, message);
  return `Mensagem enviada para ${phone}`;
}

module.exports = { createClient, getState, getQRCode, sendMessage };
