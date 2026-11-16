import localtunnel from 'localtunnel';

const PORT = 14310;
const SUBDOMAIN = 'numsland-live-node';

async function startTunnel() {
  console.log('[Tunnel] Starting persistent localtunnel bridge on port', PORT);
  try {
    const tunnel = await localtunnel({
      port: PORT,
      subdomain: SUBDOMAIN
    });

    console.log(`[Tunnel] LIVE URL: ${tunnel.url}`);

    tunnel.on('close', () => {
      console.warn('[Tunnel] Connection closed. Auto-reconnecting in 2 seconds...');
      setTimeout(startTunnel, 2000);
    });

    tunnel.on('error', (err) => {
      console.error('[Tunnel] Error occurred:', err.message);
      tunnel.close();
    });

    // Keepalive ping every 10 seconds to keep connection warm
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${tunnel.url}/api/health`, {
          headers: { 'Bypass-Tunnel-Reminder': 'true' }
        });
        if (res.status === 200) {
          // Healthy keepalive
        } else {
          console.warn('[Tunnel] Keepalive status:', res.status);
        }
      } catch (e) {
        console.warn('[Tunnel] Keepalive ping failed:', e.message);
      }
    }, 10000);

    tunnel.on('close', () => clearInterval(interval));

  } catch (err) {
    console.error('[Tunnel] Initialization error:', err.message);
    setTimeout(startTunnel, 3000);
  }
}

startTunnel();
