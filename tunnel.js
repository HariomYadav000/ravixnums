import { spawn } from 'child_process';

console.log('[Tunnel] Spawning high-speed Tunnelmole bridge on port 14310...');
const tmole = spawn('cmd.exe', ['/c', 'npx --yes tunnelmole 14310'], {
  stdio: 'inherit'
});

tmole.on('exit', (code) => {
  console.log(`[Tunnel] Process exited with code ${code}. Auto-restarting in 3s...`);
  setTimeout(() => {
    spawn('cmd.exe', ['/c', 'npx --yes tunnelmole 14310'], { stdio: 'inherit' });
  }, 3000);
});
