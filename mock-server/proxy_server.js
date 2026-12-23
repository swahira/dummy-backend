const http = require('http');
const net = require('net');
const { URL } = require('url');

const PROXY_PORT = process.env.PROXY_PORT || 8888;
const PROXY_HOST = process.env.PROXY_HOST || '127.0.0.1';

const server = http.createServer((clientReq, clientRes) => {
  let targetUrl;
  try {
    targetUrl = new URL(clientReq.url);
  } catch (err) {
    clientRes.writeHead(400, { 'Content-Type': 'text/plain' });
    clientRes.end(`Invalid proxy request URL: ${clientReq.url}`);
    return;
  }

  console.log(`[PROXY] HTTP ${clientReq.method} ${targetUrl.href}`);

  const options = {
    hostname: targetUrl.hostname,
    port: targetUrl.port || 80,
    path: `${targetUrl.pathname}${targetUrl.search}`,
    method: clientReq.method,
    headers: {
      ...clientReq.headers,
      'x-forwarded-via': 'rumour-mock-proxy',
    },
  };

  const proxyReq = http.request(options, (proxyRes) => {
    const headers = {
      ...proxyRes.headers,
      'x-mock-proxy': 'true',
    };
    clientRes.writeHead(proxyRes.statusCode || 502, headers);
    proxyRes.pipe(clientRes, { end: true });
  });

  proxyReq.on('error', (err) => {
    console.error(`[PROXY] HTTP error for ${targetUrl.href}:`, err.message);
    if (!clientRes.headersSent) {
      clientRes.writeHead(502, { 'Content-Type': 'text/plain' });
    }
    clientRes.end(`Proxy error: ${err.message}`);
  });

  clientReq.pipe(proxyReq, { end: true });
});

server.on('connect', (req, clientSocket, head) => {
  const [host, portStr] = req.url.split(':');
  const port = parseInt(portStr, 10) || 443;

  console.log(`[PROXY] CONNECT ${host}:${port}`);

  const serverSocket = net.connect(port, host, () => {
    clientSocket.write(
      'HTTP/1.1 200 Connection Established\r\n' +
        'Proxy-Agent: rumour-mock-proxy\r\n' +
        '\r\n'
    );
    if (head && head.length > 0) {
      serverSocket.write(head);
    }
    serverSocket.pipe(clientSocket);
    clientSocket.pipe(serverSocket);
  });

  serverSocket.on('error', (err) => {
    console.error(`[PROXY] CONNECT error for ${req.url}:`, err.message);
    clientSocket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
  });

  clientSocket.on('error', () => {
    serverSocket.destroy();
  });
});

server.listen(PROXY_PORT, PROXY_HOST, () => {
  console.log(`\x1b[36m[PROXY]\x1b[0m HTTP/CONNECT proxy listening at http://${PROXY_HOST}:${PROXY_PORT}`);
});
