const http = require('http');
const fs = require('fs');
const path = require('path');

const port = process.env.PORT || 3000;
const uploadDir = path.join(__dirname, 'datitos');

fs.mkdirSync(uploadDir, { recursive: true });

const messages = [];
let uploadsEnabled = true;
const MAX_CHAT_MESSAGE_LENGTH = 120;
const profilesFile = path.join(uploadDir, 'profiles.json');
const uploadsLogFile = path.join(uploadDir, 'datitoslist.txt');
let profiles = [];

function loadProfiles() {
  try {
    if (fs.existsSync(profilesFile)) {
      const data = fs.readFileSync(profilesFile, 'utf8');
      profiles = JSON.parse(data);
    } else {
      profiles = [];
      fs.writeFileSync(profilesFile, JSON.stringify(profiles, null, 2));
    }
  } catch (error) {
    profiles = [];
  }
}

function saveProfiles() {
  fs.writeFileSync(profilesFile, JSON.stringify(profiles, null, 2));
}

loadProfiles();

if (!fs.existsSync(uploadsLogFile)) {
  fs.writeFileSync(uploadsLogFile, 'Registro de subidas\n', 'utf8');
}

function sendResponse(res, statusCode, body, contentType = 'text/plain') {
  res.writeHead(statusCode, { 'Content-Type': contentType });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    const filePath = path.join(__dirname, 'index.html');
    fs.readFile(filePath, (err, data) => {
      if (err) {
        sendResponse(res, 500, 'Error al leer la página');
        return;
      }
      sendResponse(res, 200, data, 'text/html');
    });
    return;
  }

  if (req.method === 'GET' && req.url.startsWith('/chat')) {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const since = url.searchParams.get('since') || '';
    const filtered = since
      ? messages.filter((message) => message.createdAt > since)
      : messages;
    sendResponse(res, 200, JSON.stringify(filtered), 'application/json');
    return;
  }

  if (req.method === 'GET' && req.url === '/profiles') {
    sendResponse(res, 200, JSON.stringify(profiles), 'application/json');
    return;
  }

  if (req.method === 'POST' && req.url === '/profiles') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const name = String(data.name || '').trim();
        const password = String(data.password || '').trim();
        if (!name || !password) {
          sendResponse(res, 400, JSON.stringify({ ok: false, message: 'Nombre y contraseña requeridos' }), 'application/json');
          return;
        }

        const existingProfile = profiles.find((profile) => profile.name === name);
        if (existingProfile) {
          existingProfile.password = password;
          existingProfile.updatedAt = new Date().toISOString();
        } else {
          profiles.push({ name, password, createdAt: new Date().toISOString() });
        }

        saveProfiles();
        sendResponse(res, 200, JSON.stringify({ ok: true, profile: { name, password } }), 'application/json');
      } catch (error) {
        sendResponse(res, 400, JSON.stringify({ ok: false, message: 'Perfil inválido' }), 'application/json');
      }
    });
    return;
  }

  if (req.method === 'DELETE' && req.url === '/profiles') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        if (String(data.password || '') !== 'lolxd123') {
          sendResponse(res, 403, JSON.stringify({ ok: false, message: 'Contraseña incorrecta' }), 'application/json');
          return;
        }

        profiles = [];
        saveProfiles();
        sendResponse(res, 200, JSON.stringify({ ok: true }), 'application/json');
      } catch (error) {
        sendResponse(res, 400, JSON.stringify({ ok: false, message: 'Solicitud inválida' }), 'application/json');
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/chat') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const text = String(data.text || '').trim();
        const profile = String(data.profile || '').trim();
        const password = String(data.password || '').trim();
        if (!text) {
          sendResponse(res, 400, JSON.stringify({ ok: false, message: 'Escribe un mensaje' }), 'application/json');
          return;
        }
        if (text.length > MAX_CHAT_MESSAGE_LENGTH) {
          sendResponse(res, 413, JSON.stringify({ ok: false, message: 'Mensaje demasiado largo' }), 'application/json');
          return;
        }

        const storedProfile = profiles.find((candidate) => candidate.name === profile && candidate.password === password);
        if (!storedProfile) {
          sendResponse(res, 403, JSON.stringify({ ok: false, message: 'Perfil no válido' }), 'application/json');
          return;
        }

        const message = {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2),
          text,
          profile: storedProfile.name,
          createdAt: new Date().toISOString()
        };

        messages.push(message);
        if (messages.length > 100) {
          messages.splice(0, messages.length - 100);
        }

        sendResponse(res, 200, JSON.stringify({ ok: true }));
      } catch (error) {
        sendResponse(res, 400, JSON.stringify({ ok: false, message: 'Mensaje inválido' }), 'application/json');
      }
    });
    return;
  }

  if (req.method === 'DELETE' && req.url === '/chat') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        if (String(data.password || '') !== 'pepewaza123') {
          sendResponse(res, 403, JSON.stringify({ ok: false, message: 'Contraseña incorrecta' }), 'application/json');
          return;
        }

        messages.length = 0;
        sendResponse(res, 200, JSON.stringify({ ok: true }), 'application/json');
      } catch (error) {
        sendResponse(res, 400, JSON.stringify({ ok: false, message: 'Solicitud inválida' }), 'application/json');
      }
    });
    return;
  }

  if (req.method === 'GET' && req.url === '/upload-state') {
    sendResponse(res, 200, JSON.stringify({ enabled: uploadsEnabled }), 'application/json');
    return;
  }

  if (req.method === 'POST' && req.url === '/upload-state') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        uploadsEnabled = Boolean(data.enabled);
        sendResponse(res, 200, JSON.stringify({ enabled: uploadsEnabled }), 'application/json');
      } catch (error) {
        sendResponse(res, 400, JSON.stringify({ enabled: uploadsEnabled }), 'application/json');
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/upload') {
    if (!uploadsEnabled) {
      sendResponse(res, 403, 'La subida de archivos está desactivada');
      return;
    }

    const profileName = String(req.headers['x-profile-name'] || '').trim();
    const profilePassword = String(req.headers['x-profile-password'] || '').trim();
    const storedProfile = profiles.find((candidate) => candidate.name === profileName && candidate.password === profilePassword);

    if (!storedProfile) {
      sendResponse(res, 403, 'Primero crea un perfil válido antes de subir archivos');
      return;
    }

    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', async () => {
      const body = Buffer.concat(chunks);
      const boundary = req.headers['content-type']?.split('boundary=')[1];

      if (!boundary) {
        sendResponse(res, 400, 'No se recibió un archivo válido');
        return;
      }

      const raw = body.toString('utf8');
      const match = raw.match(/filename="([^"]+)"/);
      if (!match) {
        sendResponse(res, 400, 'No se encontró ningún archivo');
        return;
      }

      const fileName = match[1];
      const safeName = path.basename(fileName);
      const targetPath = path.join(uploadDir, safeName);
      const fileStart = raw.indexOf('\r\n\r\n') + 4;
      const fileEnd = raw.lastIndexOf('\r\n--' + boundary + '--');
      const fileBuffer = body.slice(fileStart, fileEnd);

      fs.writeFile(targetPath, fileBuffer, (err) => {
        if (err) {
          sendResponse(res, 500, 'Error al guardar el archivo');
          return;
        }

        const logLine = `${new Date().toISOString()} | Perfil: ${storedProfile.name} | Archivo: ${safeName}\n`;
        fs.appendFileSync(uploadsLogFile, logLine, 'utf8');
        sendResponse(res, 200, `Archivo subido correctamente: ${safeName}`);
      });
    });
    return;
  }

  sendResponse(res, 404, 'No encontrado');
});

server.listen(port, () => {
  console.log(`Servidor corriendo en http://localhost:${port}`);
});
