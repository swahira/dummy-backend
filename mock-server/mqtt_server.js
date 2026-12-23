const { Aedes } = require('aedes');
const net = require('net');
const PORT = 1883;

async function start() {
  const aedes = await Aedes.createBroker();
  const server = net.createServer(aedes.handle);

  server.on('error', function (err) {
    console.error(`\x1b[31m[MQTT-BROKER ERROR]\x1b[0m`, err.message);
  });

  server.listen(PORT, '127.0.0.1', function () {
    console.log(`\x1b[33m[MQTT-BROKER]\x1b[0m Aedes MQTT broker running at mqtt://127.0.0.1:${PORT}`);
  });

  aedes.on('client', function (client) {
    console.log(`[MQTT] Client Connected: \x1b[33m${client ? client.id : client}\x1b[0m`);
  });
}

start().catch(console.error);
