'use strict';

// Node fetch (undici) rejects the Fetch spec's "bad ports". On Windows the
// dynamic port range may include those ports, so listen(0) can occasionally
// produce a URL that fetch refuses to open. Retry until we get a safe port.
const BAD_PORTS = new Set([
  1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79, 87, 95,
  101, 102, 103, 104, 109, 110, 111, 113, 115, 117, 119, 123, 135, 137, 139, 143, 161, 179,
  389, 427, 465, 512, 513, 514, 515, 526, 530, 531, 532, 540, 548, 554, 556, 563, 587, 601,
  636, 989, 990, 993, 995, 1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566,
  6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080
]);

function isFetchSafePort(port) {
  return !BAD_PORTS.has(Number(port));
}

function listenSafe(server, host = '127.0.0.1') {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const tryListen = () => {
      const onError = (err) => {
        cleanup();
        reject(err);
      };
      const onListening = () => {
        cleanup();
        const port = server.address().port;
        if (isFetchSafePort(port)) {
          resolve(port);
          return;
        }
        attempts += 1;
        if (attempts >= 20) {
          server.close(() => reject(new Error('无法为 fetch 分配安全的本地测试端口。')));
          return;
        }
        server.close(() => tryListen());
      };
      const cleanup = () => {
        server.removeListener('error', onError);
        server.removeListener('listening', onListening);
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(0, host);
    };
    tryListen();
  });
}

module.exports = { listenSafe, isFetchSafePort };
